import { and, eq, sql } from 'drizzle-orm';
import { requireSuperAdmin } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { referralCodes } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = await requireSuperAdmin(locals);
	const [summary, users, bootstrapReferrals] = await Promise.all([
		db.execute<{
			total_users: number;
			landlords: number;
			tenants: number;
			organizations: number;
			active_tenancies: number;
		}>(sql`
			SELECT
				(SELECT count(*)::int FROM user_profiles) AS total_users,
				(SELECT count(DISTINCT user_id)::int FROM user_roles WHERE role='landlord') AS landlords,
				(SELECT count(DISTINCT user_id)::int FROM user_roles WHERE role='tenant') AS tenants,
				(SELECT count(*)::int FROM landlord_organizations) AS organizations,
				(SELECT count(*)::int FROM tenancies WHERE status='active') AS active_tenancies
		`),
		db.execute<{
			user_id: string;
			display_name: string;
			phone: string | null;
			phone_verified: boolean;
			roles: string[];
			created_at: Date;
		}>(sql`
			SELECT up.user_id,up.display_name,up.phone,up.phone_verified,up.created_at,
				COALESCE(array_agg(ur.role::text ORDER BY ur.role::text) FILTER (WHERE ur.role IS NOT NULL), '{}') AS roles
			FROM user_profiles up
			LEFT JOIN user_roles ur ON ur.user_id=up.user_id
			GROUP BY up.user_id,up.display_name,up.phone,up.phone_verified,up.created_at
			ORDER BY up.created_at DESC
			LIMIT 250
		`),
		db
			.select({ code: referralCodes.code })
			.from(referralCodes)
			.where(
				and(
					eq(referralCodes.ownerUserId, user.id),
					eq(referralCodes.role, 'landlord'),
					eq(referralCodes.isActive, true)
				)
			)
			.limit(1)
	]);

	const bootstrapReferral = bootstrapReferrals[0];
	return {
		summary: summary.rows[0],
		users: users.rows,
		bootstrapReferral: bootstrapReferral
			? {
					code: bootstrapReferral.code,
					url: `${url.origin}/auth/sign-up?ref=${encodeURIComponent(bootstrapReferral.code)}`
				}
			: null
	};
};

export const actions: Actions = {
	createLandlordReferral: async ({ locals }) => {
		const user = await requireSuperAdmin(locals);
		const existing = await db
			.select({ id: referralCodes.id })
			.from(referralCodes)
			.where(
				and(
					eq(referralCodes.ownerUserId, user.id),
					eq(referralCodes.role, 'landlord'),
					eq(referralCodes.isActive, true)
				)
			)
			.limit(1);

		if (!existing[0]) {
			const code = crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
			await db.insert(referralCodes).values({
				code,
				ownerUserId: user.id,
				role: 'landlord',
				maxUses: 1
			});
		}

		return { success: true, message: 'The first-landlord referral link is ready.' };
	}
};
