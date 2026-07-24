import { fail } from '@sveltejs/kit';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { db, sql as query } from '$lib/server/db';
import {
	paymentActivity,
	paymentDeclarations,
	paymentQrConfigs,
	properties,
	tenancies
} from '$lib/server/db/schema';
import { generateRentCharges } from '$lib/server/rent';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const [charges, payments, qrConfigs, propertyRows] = await Promise.all([
		db.execute<{
			id: string;
			period: string;
			due_date: string;
			total_due: string;
			amount_paid: string;
			status: string;
			property_name: string;
			unit_label: string;
			tenant_name: string | null;
		}>(
			sql`SELECT rc.id,rc.period,rc.due_date,rc.total_due::text,rc.amount_paid::text,rc.status,p.name AS property_name,u.label AS unit_label,nu.name AS tenant_name FROM rent_charges rc JOIN tenancies t ON t.id=rc.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id LEFT JOIN tenancy_members tm ON tm.tenancy_id=t.id LEFT JOIN neon_auth."user" nu ON nu.id=tm.user_id WHERE t.organization_id=${access.organizationId} ORDER BY rc.period DESC,p.name,u.label LIMIT 100`
		),
		db.execute<{
			id: string;
			amount: string;
			paid_at: Date;
			method: string;
			reference: string | null;
			receipt_url: string | null;
			status: string;
			tenant_name: string;
			property_name: string;
			unit_label: string;
		}>(
			sql`SELECT pd.id,pd.amount::text,pd.paid_at,pd.method,pd.reference,pd.receipt_url,pd.status,COALESCE(nu.name,'Tenant') AS tenant_name,p.name AS property_name,u.label AS unit_label FROM payment_declarations pd JOIN tenancies t ON t.id=pd.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id JOIN neon_auth."user" nu ON nu.id=pd.declared_by WHERE t.organization_id=${access.organizationId} ORDER BY CASE pd.status WHEN 'pending' THEN 0 ELSE 1 END,pd.created_at DESC LIMIT 100`
		),
		db
			.select({
				id: paymentQrConfigs.id,
				propertyId: paymentQrConfigs.propertyId,
				provider: paymentQrConfigs.provider,
				accountName: paymentQrConfigs.accountName,
				qrPayload: paymentQrConfigs.qrPayload,
				qrImageUrl: paymentQrConfigs.qrImageUrl,
				propertyName: properties.name
			})
			.from(paymentQrConfigs)
			.leftJoin(properties, eq(properties.id, paymentQrConfigs.propertyId))
			.where(
				and(
					eq(paymentQrConfigs.organizationId, access.organizationId),
					eq(paymentQrConfigs.isActive, true)
				)
			),
		db
			.select({ id: properties.id, name: properties.name })
			.from(properties)
			.where(eq(properties.organizationId, access.organizationId))
	]);
	return {
		access,
		charges: charges.rows,
		payments: payments.rows,
		qrConfigs,
		properties: propertyRows
	};
};

const paymentId = z.object({
	paymentId: z.string().uuid(),
	note: z.string().trim().max(500).optional()
});
const qrInput = z.object({
	propertyId: z.string().uuid().optional().or(z.literal('')),
	provider: z.string().trim().min(2).max(80),
	accountName: z.string().trim().min(2).max(120),
	qrPayload: z.string().trim().max(1000).optional(),
	qrImageUrl: z.string().trim().url().optional().or(z.literal(''))
});
export const actions: Actions = {
	saveQr: async ({ request, locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'finance');
		const parsed = qrInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please check the payment QR details.' });
		const propertyId = parsed.data.propertyId || null;
		if (propertyId) {
			const owned = await db
				.select({ id: properties.id })
				.from(properties)
				.where(
					and(eq(properties.id, propertyId), eq(properties.organizationId, access.organizationId))
				)
				.limit(1);
			if (!owned[0]) return fail(403, { message: 'Property not found in this workspace.' });
		}
		await db
			.update(paymentQrConfigs)
			.set({ isActive: false, updatedAt: new Date() })
			.where(
				and(
					eq(paymentQrConfigs.organizationId, access.organizationId),
					propertyId
						? eq(paymentQrConfigs.propertyId, propertyId)
						: isNull(paymentQrConfigs.propertyId),
					eq(paymentQrConfigs.isActive, true)
				)
			);
		await db.insert(paymentQrConfigs).values({
			organizationId: access.organizationId,
			propertyId,
			provider: parsed.data.provider,
			accountName: parsed.data.accountName,
			qrPayload: parsed.data.qrPayload || null,
			qrImageUrl: parsed.data.qrImageUrl || null
		});
		return { success: true, message: 'Payment QR instructions saved.' };
	},
	generate: async ({ locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'finance');
		const result = await generateRentCharges(access.organizationId);
		return {
			success: true,
			message: `${result.created} new charge${result.created === 1 ? '' : 's'} generated for ${result.period.slice(0, 7)}.`
		};
	},
	confirm: async ({ request, locals }) => {
		const { user, access } = await requireOrganizationAccess(locals, 'finance');
		const parsed = paymentId.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Invalid payment.' });
		const owned = await db
			.select({ id: paymentDeclarations.id })
			.from(paymentDeclarations)
			.innerJoin(tenancies, eq(tenancies.id, paymentDeclarations.tenancyId))
			.where(
				and(
					eq(paymentDeclarations.id, parsed.data.paymentId),
					eq(paymentDeclarations.status, 'pending'),
					eq(tenancies.organizationId, access.organizationId)
				)
			)
			.limit(1);
		if (!owned[0])
			return fail(409, { message: 'This payment has already been reviewed or is unavailable.' });
		await query.transaction([
			query`UPDATE payment_declarations SET status='confirmed',reviewed_by=${user.id},reviewed_at=now(),review_note=${parsed.data.note || null},updated_at=now() WHERE id=${parsed.data.paymentId} AND status='pending'`,
			query`WITH outstanding AS (SELECT rc.id,rc.total_due-rc.amount_paid AS balance,COALESCE(sum(rc.total_due-rc.amount_paid) OVER (ORDER BY rc.due_date,rc.created_at ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS before_amount FROM rent_charges rc JOIN payment_declarations pd ON pd.tenancy_id=rc.tenancy_id WHERE pd.id=${parsed.data.paymentId} AND rc.status IN ('pending','partial','overdue') ORDER BY rc.due_date,rc.created_at) INSERT INTO payment_allocations(payment_id,charge_id,amount) SELECT pd.id,o.id,LEAST(o.balance,GREATEST(0,pd.amount-o.before_amount)) FROM payment_declarations pd CROSS JOIN outstanding o WHERE pd.id=${parsed.data.paymentId} AND pd.amount-o.before_amount>0 ON CONFLICT DO NOTHING`,
			query`WITH totals AS (SELECT charge_id,sum(amount) AS amount FROM payment_allocations GROUP BY charge_id) UPDATE rent_charges rc SET amount_paid=LEAST(rc.total_due,totals.amount),status=CASE WHEN totals.amount>=rc.total_due THEN 'paid'::jomrent_charge_status ELSE 'partial'::jomrent_charge_status END,updated_at=now() FROM totals WHERE rc.id=totals.charge_id AND EXISTS(SELECT 1 FROM payment_allocations current_payment WHERE current_payment.payment_id=${parsed.data.paymentId} AND current_payment.charge_id=rc.id)`,
			query`INSERT INTO payment_activity(payment_id,actor_user_id,action,details) VALUES(${parsed.data.paymentId},${user.id},'confirmed',jsonb_build_object('note',${parsed.data.note || ''}))`,
			query`INSERT INTO notification_queue(user_id,channel,template,payload,scheduled_for) SELECT pd.declared_by,'email','payment-confirmed',jsonb_build_object('paymentId',pd.id,'amount',pd.amount),now() FROM payment_declarations pd WHERE pd.id=${parsed.data.paymentId}`
		]);
		return { success: true, message: 'Payment confirmed and allocated to outstanding rent.' };
	},
	reject: async ({ request, locals }) => {
		const { user, access } = await requireOrganizationAccess(locals, 'finance');
		const parsed = paymentId.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Invalid payment.' });
		const updated = await db
			.update(paymentDeclarations)
			.set({
				status: 'rejected',
				reviewedBy: user.id,
				reviewedAt: new Date(),
				reviewNote: parsed.data.note || 'Rejected by landlord',
				updatedAt: new Date()
			})
			.where(
				and(
					eq(paymentDeclarations.id, parsed.data.paymentId),
					eq(paymentDeclarations.status, 'pending'),
					sql`EXISTS (SELECT 1 FROM tenancies t WHERE t.id=${paymentDeclarations.tenancyId} AND t.organization_id=${access.organizationId})`
				)
			)
			.returning({ id: paymentDeclarations.id });
		if (!updated[0]) return fail(409, { message: 'Payment could not be rejected.' });
		await db.insert(paymentActivity).values({
			paymentId: parsed.data.paymentId,
			actorUserId: user.id,
			action: 'rejected',
			details: { note: parsed.data.note || '' }
		});
		await db.execute(
			sql`INSERT INTO notification_queue(user_id,channel,template,payload,scheduled_for) SELECT pd.declared_by,'email','payment-rejected',jsonb_build_object('paymentId',pd.id,'amount',pd.amount,'note',${parsed.data.note || ''}),now() FROM payment_declarations pd WHERE pd.id=${parsed.data.paymentId}`
		);
		return { success: true, message: 'Payment rejected.' };
	}
};
