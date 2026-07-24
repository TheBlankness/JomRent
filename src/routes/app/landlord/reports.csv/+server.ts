import { sql } from 'drizzle-orm';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';
function csv(value: unknown) {
	const text = String(value ?? '');
	return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
export const GET: RequestHandler = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals, 'finance');
	const rows = await db.execute(
		sql`SELECT p.name AS property,u.label AS unit,rc.period,rc.due_date,rc.total_due::text,rc.amount_paid::text,(rc.total_due-rc.amount_paid)::text AS outstanding,rc.status FROM rent_charges rc JOIN tenancies t ON t.id=rc.tenancy_id JOIN units u ON u.id=t.unit_id JOIN properties p ON p.id=u.property_id WHERE t.organization_id=${access.organizationId} ORDER BY rc.period DESC,p.name,u.label`
	);
	const lines = [
		[
			'Property',
			'Unit',
			'Period',
			'Due date',
			'Total due (MYR)',
			'Paid (MYR)',
			'Outstanding (MYR)',
			'Status'
		],
		...rows.rows.map((row: any) => [
			row.property,
			row.unit,
			row.period,
			row.due_date,
			row.total_due,
			row.amount_paid,
			row.outstanding,
			row.status
		])
	]
		.map((row) => row.map(csv).join(','))
		.join('\r\n');
	return new Response('\uFEFF' + lines, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="jomrent-rent-report-${new Date().toISOString().slice(0, 10)}.csv"`
		}
	});
};
