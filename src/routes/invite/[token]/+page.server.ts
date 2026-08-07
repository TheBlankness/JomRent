import { fail, redirect } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { normalizePhone } from '$lib/phone';
import { hashToken } from '$lib/server/crypto';
import { requireUser } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import {
	tenancyMembers,
	tenantInvitations,
	tenantProfiles,
	userProfiles,
	userRoles
} from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

async function invitation(token: string) {
	const tokenHash = await hashToken(token);
	const result = await db.execute<{
		id: string;
		tenancy_id: string;
		phone: string;
		status: string;
		expires_at: Date;
		property_name: string;
		unit_label: string;
		monthly_rent: string;
	}>(
		sql`SELECT ti.id,ti.tenancy_id,ti.phone,ti.status,ti.expires_at,p.name AS property_name,u.label AS unit_label,t.monthly_rent::text FROM tenant_invitations ti JOIN tenancies t ON t.id=ti.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id WHERE ti.token_hash=${tokenHash} LIMIT 1`
	);
	return result.rows[0] ?? null;
}
export const load: PageServerLoad = async ({ params, locals, url }) => {
	const invite = await invitation(params.token);
	if (!invite) return { invite: null, user: locals.user };
	if (!locals.user) throw redirect(303, `/auth/sign-up?next=${encodeURIComponent(url.pathname)}`);
	return { invite, user: locals.user };
};
export const actions: Actions = {
	default: async ({ params, locals }) => {
		const user = requireUser(locals);
		const invite = await invitation(params.token);
		if (!invite || invite.status !== 'pending' || new Date(invite.expires_at) < new Date())
			return fail(410, { message: 'This invitation is no longer valid.' });
		const phone = normalizePhone(user.phoneNumber ?? locals.profile?.phone ?? '');
		if (phone !== invite.phone)
			return fail(403, { message: `Sign in with ${invite.phone} to accept this invitation.` });
		await db
			.insert(userProfiles)
			.values({
				userId: user.id,
				displayName: user.name,
				phone,
				phoneVerified: true,
				onboardingCompleted: true
			})
			.onConflictDoUpdate({
				target: userProfiles.userId,
				set: { phone, phoneVerified: true, onboardingCompleted: true, updatedAt: new Date() }
			});
		await db.insert(userRoles).values({ userId: user.id, role: 'tenant' }).onConflictDoNothing();
		await db.insert(tenantProfiles).values({ userId: user.id }).onConflictDoNothing();
		await db
			.insert(tenancyMembers)
			.values({ tenancyId: invite.tenancy_id, userId: user.id })
			.onConflictDoNothing();
		await db
			.update(tenantInvitations)
			.set({ status: 'accepted', acceptedBy: user.id, acceptedAt: new Date() })
			.where(and(eq(tenantInvitations.id, invite.id), eq(tenantInvitations.status, 'pending')));
		throw redirect(303, '/app/tenant');
	}
};
