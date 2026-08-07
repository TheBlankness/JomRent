import { fail } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { normalizePhone } from '$lib/phone';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { createInvitationToken, hashToken } from '$lib/server/crypto';
import { db } from '$lib/server/db';
import { tenancies, tenantInvitations } from '$lib/server/db/schema';
import { createTenancy, listAvailableUnits } from '$lib/server/tenancies';
import { tenancyInput } from '$lib/tenancy';
import type { Actions, PageServerLoad } from './$types';

const invitationInput = z.object({
	tenancyId: z.string().uuid(),
	phone: z
		.string()
		.trim()
		.transform(normalizePhone)
		.pipe(z.string().regex(/^\+[1-9]\d{7,14}$/))
});

export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const [available, tenancyRows] = await Promise.all([
		listAvailableUnits(access.organizationId),
		db.execute<{
			id: string;
			status: string;
			start_date: string;
			end_date: string | null;
			monthly_rent: string;
			unit_label: string;
			property_name: string;
			tenant_name: string | null;
			tenant_phone: string | null;
		}>(sql`
			SELECT t.id,t.status,t.start_date,t.end_date,t.monthly_rent::text,u.label AS unit_label,p.name AS property_name,nu.name AS tenant_name,up.phone AS tenant_phone
			FROM tenancies t JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id
			LEFT JOIN LATERAL (SELECT tm.user_id FROM tenancy_members tm WHERE tm.tenancy_id=t.id ORDER BY tm.joined_at LIMIT 1) member ON true
			LEFT JOIN neon_auth."user" nu ON nu.id=member.user_id
			LEFT JOIN user_profiles up ON up.user_id=member.user_id
			WHERE t.organization_id=${access.organizationId} ORDER BY t.created_at DESC
		`)
	]);
	return { access, units: available, tenancies: tenancyRows.rows };
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'records');
		const parsed = tenancyInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success)
			return fail(400, {
				message: parsed.error.issues[0]?.message ?? 'Please check the tenancy terms.'
			});
		const result = await createTenancy(access.organizationId, parsed.data);
		if (!result.ok) return fail(result.status, { message: result.message });
		return { success: true, message: 'Tenancy created.' };
	},
	invite: async ({ request, locals, url }) => {
		const { user, access } = await requireOrganizationAccess(locals, 'records');
		const parsed = invitationInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Enter a valid tenant WhatsApp number.' });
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
			phone: parsed.data.phone,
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
