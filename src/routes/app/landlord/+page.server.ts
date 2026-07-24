import { sql } from 'drizzle-orm';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const stats = await db.execute<{
		properties: number;
		units: number;
		occupied: number;
		billed: string;
		collected: string;
		outstanding: string;
		expenses: string;
		open_issues: number;
		aging_1_7: string;
		aging_8_30: string;
		aging_31_plus: string;
	}>(sql`
		SELECT
			(SELECT count(*)::int FROM properties WHERE organization_id = ${access.organizationId} AND status = 'active') AS properties,
			(SELECT count(*)::int FROM units u JOIN properties p ON p.id = u.property_id WHERE p.organization_id = ${access.organizationId} AND u.status <> 'inactive') AS units,
			(SELECT count(*)::int FROM units u JOIN properties p ON p.id = u.property_id WHERE p.organization_id = ${access.organizationId} AND u.status = 'occupied') AS occupied,
			COALESCE((SELECT sum(rc.total_due) FROM rent_charges rc JOIN tenancies t ON t.id = rc.tenancy_id WHERE t.organization_id = ${access.organizationId} AND rc.period = date_trunc('month', current_date)::date), 0)::text AS billed,
			COALESCE((SELECT sum(rc.amount_paid) FROM rent_charges rc JOIN tenancies t ON t.id = rc.tenancy_id WHERE t.organization_id = ${access.organizationId} AND rc.period = date_trunc('month', current_date)::date), 0)::text AS collected,
			COALESCE((SELECT sum(rc.total_due - rc.amount_paid) FROM rent_charges rc JOIN tenancies t ON t.id = rc.tenancy_id WHERE t.organization_id = ${access.organizationId} AND rc.status IN ('pending','partial','overdue')), 0)::text AS outstanding,
			COALESCE((SELECT sum(e.amount) FROM expenses e WHERE e.organization_id = ${access.organizationId} AND date_trunc('month', e.incurred_on) = date_trunc('month', current_date)), 0)::text AS expenses,
			(SELECT count(*)::int FROM maintenance_reports mr WHERE mr.organization_id = ${access.organizationId} AND mr.status NOT IN ('resolved','closed')) AS open_issues,
			COALESCE((SELECT sum(rc.total_due-rc.amount_paid) FROM rent_charges rc JOIN tenancies t ON t.id=rc.tenancy_id WHERE t.organization_id=${access.organizationId} AND rc.status IN ('pending','partial','overdue') AND current_date-rc.due_date BETWEEN 1 AND 7),0)::text AS aging_1_7,
			COALESCE((SELECT sum(rc.total_due-rc.amount_paid) FROM rent_charges rc JOIN tenancies t ON t.id=rc.tenancy_id WHERE t.organization_id=${access.organizationId} AND rc.status IN ('pending','partial','overdue') AND current_date-rc.due_date BETWEEN 8 AND 30),0)::text AS aging_8_30,
			COALESCE((SELECT sum(rc.total_due-rc.amount_paid) FROM rent_charges rc JOIN tenancies t ON t.id=rc.tenancy_id WHERE t.organization_id=${access.organizationId} AND rc.status IN ('pending','partial','overdue') AND current_date-rc.due_date > 30),0)::text AS aging_31_plus
	`);
	const recent = await db.execute<{
		id: string;
		amount: string;
		status: string;
		paid_at: Date;
		tenant_name: string;
		property_name: string;
		unit_label: string;
	}>(sql`
		SELECT pd.id, pd.amount::text, pd.status, pd.paid_at,
		       COALESCE(nu.name, 'Tenant') AS tenant_name,
		       p.name AS property_name, u.label AS unit_label
		FROM payment_declarations pd
		JOIN tenancies t ON t.id = pd.tenancy_id
		JOIN units u ON u.id = t.unit_id
		JOIN properties p ON p.id = u.property_id
		LEFT JOIN neon_auth."user" nu ON nu.id = pd.declared_by
		WHERE t.organization_id = ${access.organizationId}
		ORDER BY pd.created_at DESC
		LIMIT 6
	`);
	return { access, stats: stats.rows[0], recent: recent.rows };
};
