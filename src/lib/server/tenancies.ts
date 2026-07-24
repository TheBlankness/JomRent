import { sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import type { TenancyInput } from '$lib/tenancy';

export type AvailableUnit = {
	id: string;
	label: string;
	property_name: string;
	monthly_rent: string;
	security_deposit: string;
	status: string;
};

export async function listAvailableUnits(organizationId: string) {
	const result = await db.execute<AvailableUnit>(sql`
		SELECT
			u.id,
			u.label,
			p.name AS property_name,
			u.monthly_rent::text,
			u.security_deposit::text,
			u.status
		FROM units u
		JOIN properties p ON p.id = u.property_id
		WHERE p.organization_id = ${organizationId}
			AND u.status = 'vacant'
		ORDER BY p.name, u.label
	`);
	return result.rows;
}

export async function createTenancy(organizationId: string, input: TenancyInput) {
	try {
		const created = await db.execute<{ id: string }>(sql`
			WITH claimed_unit AS (
				UPDATE units u
				SET status = 'occupied', updated_at = now()
				FROM properties p
				WHERE u.id = ${input.unitId}
					AND p.id = u.property_id
					AND p.organization_id = ${organizationId}
					AND u.status = 'vacant'
					AND NOT EXISTS (
						SELECT 1
						FROM tenancies existing
						WHERE existing.unit_id = u.id
							AND existing.status = 'active'
					)
				RETURNING u.id
			)
			INSERT INTO tenancies (
				organization_id,
				unit_id,
				start_date,
				end_date,
				monthly_rent,
				security_deposit,
				due_day,
				grace_days,
				late_fee_type,
				late_fee_value,
				status
			)
			SELECT
				${organizationId},
				claimed_unit.id,
				${input.startDate},
				${input.endDate || null},
				${input.monthlyRent},
				${input.securityDeposit},
				${input.dueDay},
				${input.graceDays},
				${input.lateFeeType},
				${input.lateFeeValue},
				'active'
			FROM claimed_unit
			RETURNING id
		`);

		if (!created.rows[0]) {
			return {
				ok: false as const,
				status: 409,
				message: 'This unit is unavailable or already has an active tenancy.'
			};
		}
		return { ok: true as const, id: created.rows[0].id };
	} catch (cause) {
		if ((cause as { code?: string }).code === '23505') {
			return {
				ok: false as const,
				status: 409,
				message: 'This unit already has an active tenancy.'
			};
		}
		throw cause;
	}
}
