import { sql } from 'drizzle-orm';
import { requireCron } from '$lib/server/jobs';
import { db } from '$lib/server/db';
import { generateRentCharges } from '$lib/server/rent';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ request }) => {
	requireCron(request);
	const organizations = await db.execute<{ organization_id: string }>(
		sql`SELECT organization_id FROM landlord_organizations ORDER BY organization_id`
	);
	let created = 0;
	for (const organization of organizations.rows) {
		const result = await generateRentCharges(organization.organization_id);
		created += result.created;
	}
	await db.execute(sql`
		UPDATE rent_charges rc
		SET late_fee = CASE
				WHEN t.late_fee_type = 'percentage' THEN round(rc.rent_amount * t.late_fee_value / 100, 2)
				WHEN t.late_fee_type = 'fixed' THEN t.late_fee_value
				ELSE 0
			END,
			total_due = rc.rent_amount + rc.adjustments + CASE
				WHEN t.late_fee_type = 'percentage' THEN round(rc.rent_amount * t.late_fee_value / 100, 2)
				WHEN t.late_fee_type = 'fixed' THEN t.late_fee_value
				ELSE 0
			END,
			status = 'overdue',
			updated_at = now()
		FROM tenancies t
		WHERE t.id = rc.tenancy_id
			AND rc.status IN ('pending','partial','overdue')
			AND current_date > rc.due_date + t.grace_days
	`);
	await db.execute(sql`
		WITH reminders AS (
			SELECT
				tm.user_id,
				'rent-reminder'::text AS template,
				jsonb_build_object(
					'chargeId', rc.id,
					'amountDue', rc.total_due - rc.amount_paid,
					'dueDate', rc.due_date
				) AS payload
			FROM rent_charges rc
			JOIN tenancy_members tm ON tm.tenancy_id = rc.tenancy_id
			WHERE rc.status IN ('pending', 'partial')
				AND rc.due_date BETWEEN current_date AND current_date + interval '3 days'
			UNION ALL
			SELECT
				tm.user_id,
				'late-payment-warning'::text AS template,
				jsonb_build_object(
					'chargeId', rc.id,
					'amountDue', rc.total_due - rc.amount_paid,
					'dueDate', rc.due_date,
					'lateFee', rc.late_fee
				) AS payload
			FROM rent_charges rc
			JOIN tenancy_members tm ON tm.tenancy_id = rc.tenancy_id
			WHERE rc.status = 'overdue'
		),
		deliveries AS (
			SELECT reminders.*, 'email'::text AS channel
			FROM reminders
			UNION ALL
			SELECT reminders.*, 'whatsapp'::text AS channel
			FROM reminders
			JOIN notification_preferences preferences
				ON preferences.user_id = reminders.user_id
				AND preferences.whatsapp_enabled = true
				AND preferences.whatsapp_number IS NOT NULL
		)
		INSERT INTO notification_queue (
			user_id,
			channel,
			template,
			payload,
			scheduled_for
		)
		SELECT
			deliveries.user_id,
			deliveries.channel,
			deliveries.template,
			deliveries.payload,
			now()
		FROM deliveries
		WHERE NOT EXISTS (
			SELECT 1
			FROM notification_queue queued
			WHERE queued.user_id = deliveries.user_id
				AND queued.channel = deliveries.channel
				AND queued.template = deliveries.template
				AND queued.payload->>'chargeId' = deliveries.payload->>'chargeId'
		)
	`);
	return Response.json({
		ok: true,
		organizations: organizations.rows.length,
		chargesCreated: created
	});
};
