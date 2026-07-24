import { fail } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requirePortalRole, requireTenancyAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { paymentActivity, paymentDeclarations, tenancyMembers } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const { user } = await requirePortalRole(locals, ['tenant']);
	const [charges, payments, homes, qrConfigs] = await Promise.all([
		db.execute(
			sql`SELECT rc.id,rc.period,rc.due_date,rc.total_due::text,rc.amount_paid::text,rc.status,p.name AS property_name,u.label AS unit_label FROM rent_charges rc JOIN tenancies t ON t.id=rc.tenancy_id JOIN tenancy_members tm ON tm.tenancy_id=t.id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id WHERE tm.user_id=${user.id} ORDER BY rc.period DESC`
		),
		db.execute(
			sql`SELECT pd.id,pd.tenancy_id,pd.amount::text,pd.paid_at,pd.method,pd.reference,pd.receipt_url,pd.status,p.name AS property_name,u.label AS unit_label FROM payment_declarations pd JOIN tenancies t ON t.id=pd.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id WHERE pd.declared_by=${user.id} ORDER BY pd.created_at DESC`
		),
		db
			.select({ tenancyId: tenancyMembers.tenancyId })
			.from(tenancyMembers)
			.where(eq(tenancyMembers.userId, user.id)),
		db.execute<{
			id: string;
			provider: string;
			account_name: string;
			qr_payload: string | null;
			qr_image_url: string | null;
			property_name: string;
		}>(
			sql`SELECT DISTINCT q.id,q.provider,q.account_name,q.qr_payload,q.qr_image_url,p.name AS property_name FROM tenancy_members tm JOIN tenancies t ON t.id=tm.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id JOIN payment_qr_configs q ON q.organization_id=t.organization_id AND q.is_active=true AND (q.property_id=u.property_id OR q.property_id IS NULL) WHERE tm.user_id=${user.id} ORDER BY q.id,p.name`
		)
	]);
	return { charges: charges.rows, payments: payments.rows, homes, qrConfigs: qrConfigs.rows };
};
const input = z.object({
	tenancyId: z.string().uuid(),
	amount: z.coerce.number().positive(),
	paidAt: z.string().min(10),
	method: z.string().trim().min(2).max(40),
	reference: z.string().trim().max(120).optional(),
	receiptUrl: z.string().trim().url().optional().or(z.literal(''))
});
export const actions: Actions = {
	declare: async ({ request, locals }) => {
		const parsed = input.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please check the payment details.' });
		const { user } = await requireTenancyAccess(locals, parsed.data.tenancyId);
		const inserted = await db
			.insert(paymentDeclarations)
			.values({
				tenancyId: parsed.data.tenancyId,
				declaredBy: user.id,
				amount: String(parsed.data.amount),
				paidAt: new Date(parsed.data.paidAt),
				method: parsed.data.method,
				reference: parsed.data.reference || null,
				receiptUrl: parsed.data.receiptUrl || null
			})
			.returning({ id: paymentDeclarations.id });
		await db.insert(paymentActivity).values({
			paymentId: inserted[0].id,
			actorUserId: user.id,
			action: 'declared',
			details: { method: parsed.data.method }
		});
		await db.execute(
			sql`INSERT INTO notification_queue(user_id,channel,template,payload,scheduled_for) SELECT op.user_id,'email','payment-declared',jsonb_build_object('paymentId',${inserted[0].id},'amount',${parsed.data.amount}),now() FROM organization_permissions op JOIN tenancies t ON t.organization_id=op.organization_id WHERE t.id=${parsed.data.tenancyId} AND op.role IN ('owner','admin','manager','accountant')`
		);
		return { success: true, message: 'Payment declared. Your landlord can now review it.' };
	}
};
