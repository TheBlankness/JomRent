import { sql } from 'drizzle-orm';
import { requirePortalRole } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const { user } = await requirePortalRole(locals, ['tenant']);
	const [homes, summary, recent] = await Promise.all([
		db.execute(
			sql`SELECT t.id,p.name AS property_name,u.label AS unit_label,t.start_date,t.end_date,t.monthly_rent::text,t.due_day,t.status,(SELECT pq.qr_image_url FROM payment_qr_configs pq WHERE pq.organization_id=t.organization_id AND pq.is_active=true AND (pq.property_id=p.id OR pq.property_id IS NULL) ORDER BY pq.property_id NULLS LAST LIMIT 1) AS qr_image_url FROM tenancy_members tm JOIN tenancies t ON t.id=tm.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id WHERE tm.user_id=${user.id} ORDER BY t.status='active' DESC`
		),
		db.execute(
			sql`SELECT COALESCE(sum(rc.total_due-rc.amount_paid) FILTER(WHERE rc.status IN('pending','partial','overdue')),0)::text AS outstanding,COALESCE(sum(rc.amount_paid),0)::text AS paid_total,count(*) FILTER(WHERE rc.status='overdue')::int AS overdue,(SELECT count(*)::int FROM maintenance_reports mr WHERE mr.reported_by=${user.id} AND mr.status NOT IN('resolved','closed')) AS open_issues FROM tenancy_members tm LEFT JOIN rent_charges rc ON rc.tenancy_id=tm.tenancy_id WHERE tm.user_id=${user.id}`
		),
		db.execute(
			sql`SELECT pd.id,pd.amount::text,pd.status,pd.paid_at,p.name AS property_name,u.label AS unit_label FROM payment_declarations pd JOIN tenancies t ON t.id=pd.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id WHERE pd.declared_by=${user.id} ORDER BY pd.created_at DESC LIMIT 5`
		)
	]);
	return { homes: homes.rows, summary: summary.rows[0], recent: recent.rows };
};
