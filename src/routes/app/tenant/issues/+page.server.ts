import { fail } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requirePortalRole, requireTenancyAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import {
	issueActivity,
	maintenanceAttachments,
	maintenanceReports,
	tenancyMembers,
	tenancies,
	units
} from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const { user } = await requirePortalRole(locals, ['tenant']);
	const [issues, homes] = await Promise.all([
		db.execute(
			sql`SELECT mr.id,mr.title,mr.description,mr.type,mr.priority,mr.status,mr.created_at,p.name AS property_name,u.label AS unit_label FROM maintenance_reports mr JOIN properties p ON p.id=mr.property_id LEFT JOIN units u ON u.id=mr.unit_id WHERE mr.reported_by=${user.id} ORDER BY mr.created_at DESC`
		),
		db
			.select({
				tenancyId: tenancyMembers.tenancyId,
				organizationId: tenancies.organizationId,
				propertyId: units.propertyId,
				unitId: units.id,
				label: units.label
			})
			.from(tenancyMembers)
			.innerJoin(tenancies, eq(tenancies.id, tenancyMembers.tenancyId))
			.innerJoin(units, eq(units.id, tenancies.unitId))
			.where(eq(tenancyMembers.userId, user.id))
	]);
	return { issues: issues.rows, homes };
};
const input = z.object({
	tenancyId: z.string().uuid(),
	type: z.enum(['maintenance', 'damage']),
	priority: z.enum(['low', 'normal', 'high', 'urgent']),
	title: z.string().trim().min(3).max(140),
	description: z.string().trim().min(10).max(2000),
	attachmentUrl: z.string().trim().url().optional().or(z.literal(''))
});
export const actions: Actions = {
	create: async ({ request, locals }) => {
		const parsed = input.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please add a clear title and description.' });
		const access = await requireTenancyAccess(locals, parsed.data.tenancyId);
		const home = await db
			.select({ propertyId: units.propertyId, unitId: units.id })
			.from(tenancies)
			.innerJoin(units, eq(units.id, tenancies.unitId))
			.where(eq(tenancies.id, parsed.data.tenancyId))
			.limit(1);
		if (!home[0]) return fail(404, { message: 'Tenancy not found.' });
		const inserted = await db
			.insert(maintenanceReports)
			.values({
				organizationId: access.organizationId,
				propertyId: home[0].propertyId,
				unitId: home[0].unitId,
				tenancyId: parsed.data.tenancyId,
				reportedBy: access.user.id,
				type: parsed.data.type,
				priority: parsed.data.priority,
				title: parsed.data.title,
				description: parsed.data.description
			})
			.returning({ id: maintenanceReports.id });
		await db.insert(issueActivity).values({
			reportId: inserted[0].id,
			actorUserId: access.user.id,
			action: 'reported',
			details: { priority: parsed.data.priority }
		});
		if (parsed.data.attachmentUrl)
			await db.insert(maintenanceAttachments).values({
				reportId: inserted[0].id,
				uploadedBy: access.user.id,
				fileUrl: parsed.data.attachmentUrl,
				fileName: 'Tenant attachment'
			});
		await db.execute(
			sql`INSERT INTO notification_queue(user_id,channel,template,payload,scheduled_for) SELECT op.user_id,'email','maintenance-reported',jsonb_build_object('reportId',${inserted[0].id},'title',${parsed.data.title},'priority',${parsed.data.priority}),now() FROM organization_permissions op WHERE op.organization_id=${access.organizationId} AND op.role IN ('owner','admin','manager')`
		);
		return { success: true, message: 'Report sent to your landlord.' };
	}
};
