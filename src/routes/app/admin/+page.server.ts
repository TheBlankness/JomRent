import { sql } from 'drizzle-orm';
import { requireSuperAdmin } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireSuperAdmin(locals);
	const [summary, users] = await Promise.all([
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
		`)
	]);

	return { summary: summary.rows[0], users: users.rows };
};
