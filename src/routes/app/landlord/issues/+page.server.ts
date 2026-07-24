import { fail } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { issueActivity, maintenanceReports } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const rows = await db.execute(
		sql`SELECT mr.*,p.name AS property_name,u.label AS unit_label,nu.name AS reporter_name,COALESCE((SELECT json_agg(json_build_object('action',ia.action,'details',ia.details,'createdAt',ia.created_at) ORDER BY ia.created_at DESC) FROM issue_activity ia WHERE ia.report_id=mr.id),'[]') AS activity FROM maintenance_reports mr JOIN properties p ON p.id=mr.property_id LEFT JOIN units u ON u.id=mr.unit_id JOIN neon_auth."user" nu ON nu.id=mr.reported_by WHERE mr.organization_id=${access.organizationId} ORDER BY CASE mr.status WHEN 'open' THEN 0 WHEN 'acknowledged' THEN 1 WHEN 'in_progress' THEN 2 ELSE 3 END,mr.created_at DESC`
	);
	return { access, issues: rows.rows };
};
const input = z.object({
	reportId: z.string().uuid(),
	status: z.enum(['open', 'acknowledged', 'in_progress', 'resolved', 'closed']),
	assignedTo: z.string().trim().max(120).optional(),
	actualCost: z.coerce.number().min(0).optional(),
	note: z.string().trim().max(500).optional()
});
export const actions: Actions = {
	update: async ({ request, locals }) => {
		const { user, access } = await requireOrganizationAccess(locals, 'records');
		const parsed = input.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please check the issue update.' });
		const updated = await db
			.update(maintenanceReports)
			.set({
				status: parsed.data.status,
				assignedTo: parsed.data.assignedTo || null,
				actualCost: parsed.data.actualCost === undefined ? null : String(parsed.data.actualCost),
				resolvedAt: ['resolved', 'closed'].includes(parsed.data.status) ? new Date() : null,
				updatedAt: new Date()
			})
			.where(
				and(
					eq(maintenanceReports.id, parsed.data.reportId),
					eq(maintenanceReports.organizationId, access.organizationId)
				)
			)
			.returning({ id: maintenanceReports.id });
		if (!updated[0]) return fail(404, { message: 'Issue not found.' });
		await db.insert(issueActivity).values({
			reportId: parsed.data.reportId,
			actorUserId: user.id,
			action: `status:${parsed.data.status}`,
			details: { note: parsed.data.note || '', assignedTo: parsed.data.assignedTo || null }
		});
		await db.execute(
			sql`INSERT INTO notification_queue(user_id,channel,template,payload,scheduled_for) SELECT mr.reported_by,'email','maintenance-updated',jsonb_build_object('reportId',mr.id,'status',${parsed.data.status},'note',${parsed.data.note || ''}),now() FROM maintenance_reports mr WHERE mr.id=${parsed.data.reportId}`
		);
		return { success: true, message: 'Issue updated.' };
	}
};
