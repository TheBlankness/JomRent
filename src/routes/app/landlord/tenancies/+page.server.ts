import { fail } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { createInvitationToken, hashToken } from '$lib/server/crypto';
import { db } from '$lib/server/db';
import { properties, tenancies, tenantInvitations, units } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

const tenancyInput = z.object({
	unitId: z.string().uuid(),
	startDate: z.string().date(),
	endDate: z.string().date().optional().or(z.literal('')),
	monthlyRent: z.coerce.number().positive(),
	securityDeposit: z.coerce.number().min(0),
	dueDay: z.coerce.number().int().min(1).max(28),
	graceDays: z.coerce.number().int().min(0).max(30),
	lateFeeType: z.enum(['none', 'fixed', 'percentage']),
	lateFeeValue: z.coerce.number().min(0)
});
const invitationInput = z.object({
	tenancyId: z.string().uuid(),
	email: z
		.string()
		.trim()
		.email()
		.transform((value) => value.toLowerCase())
});

export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const [available, tenancyRows] = await Promise.all([
		db.execute<{
			id: string;
			label: string;
			property_name: string;
			monthly_rent: string;
			security_deposit: string;
			status: string;
		}>(sql`
			SELECT u.id,u.label,p.name AS property_name,u.monthly_rent::text,u.security_deposit::text,u.status FROM units u JOIN properties p ON p.id=u.property_id WHERE p.organization_id=${access.organizationId} AND u.status = 'vacant' ORDER BY p.name,u.label
		`),
		db.execute<{
			id: string;
			status: string;
			start_date: string;
			end_date: string | null;
			monthly_rent: string;
			unit_label: string;
			property_name: string;
			tenant_name: string | null;
			tenant_email: string | null;
		}>(sql`
			SELECT t.id,t.status,t.start_date,t.end_date,t.monthly_rent::text,u.label AS unit_label,p.name AS property_name,nu.name AS tenant_name,nu.email AS tenant_email
			FROM tenancies t JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id
			LEFT JOIN LATERAL (SELECT tm.user_id FROM tenancy_members tm WHERE tm.tenancy_id=t.id ORDER BY tm.joined_at LIMIT 1) member ON true
			LEFT JOIN neon_auth."user" nu ON nu.id=member.user_id
			WHERE t.organization_id=${access.organizationId} ORDER BY t.created_at DESC
		`)
	]);
	return { access, units: available.rows, tenancies: tenancyRows.rows };
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'records');
		const parsed = tenancyInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please check the tenancy terms.' });
		const owned = await db
			.select({ id: units.id })
			.from(units)
			.innerJoin(properties, eq(properties.id, units.propertyId))
			.where(
				and(
					eq(units.id, parsed.data.unitId),
					eq(units.status, 'vacant'),
					eq(properties.organizationId, access.organizationId)
				)
			)
			.limit(1);
		if (!owned[0])
			return fail(409, { message: 'This unit is unavailable or already has an active tenancy.' });
		try {
			await query.transaction([
				query`INSERT INTO tenancies(organization_id,unit_id,start_date,end_date,monthly_rent,security_deposit,due_day,grace_days,late_fee_type,late_fee_value,status) VALUES(${access.organizationId},${parsed.data.unitId},${parsed.data.startDate},${parsed.data.endDate || null},${parsed.data.monthlyRent},${parsed.data.securityDeposit},${parsed.data.dueDay},${parsed.data.graceDays},${parsed.data.lateFeeType},${parsed.data.lateFeeValue},'active')`,
				query`UPDATE units SET status='occupied',updated_at=now() WHERE id=${parsed.data.unitId} AND status='vacant'`
			]);
		} catch (cause) {
			if ((cause as { code?: string }).code === '23505')
				return fail(409, { message: 'This unit already has an active tenancy.' });
			throw cause;
		}
		return { success: true, message: 'Tenancy created.' };
	},
	invite: async ({ request, locals, url }) => {
		const { user, access } = await requireOrganizationAccess(locals, 'records');
		const parsed = invitationInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Enter a valid tenant email.' });
		const owned = await db
			.select({ id: tenancies.id })
			.from(tenancies)
			.where(
				and(
					eq(tenancies.id, parsed.data.tenancyId),
					eq(tenancies.organizationId, access.organizationId)
				)
			)
			.limit(1);
		if (!owned[0]) return fail(403, { message: 'Tenancy not found.' });
		const token = createInvitationToken();
		const tokenHash = await hashToken(token);
		const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
		await db.insert(tenantInvitations).values({
			tenancyId: parsed.data.tenancyId,
			email: parsed.data.email,
			tokenHash,
			invitedBy: user.id,
			expiresAt
		});
		return {
			success: true,
			message: 'Invitation created. Copy this secure link and send it to the tenant.',
			inviteUrl: `${url.origin}/invite/${token}`
		};
	}
};
