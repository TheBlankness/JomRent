import { and, eq, lte } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { rentCharges, tenancies } from '$lib/server/db/schema';
import { monthPeriod } from '$lib/server/finance';

export async function generateRentCharges(organizationId: string, date = new Date()) {
	const period = monthPeriod(date);
	const active = await db
		.select()
		.from(tenancies)
		.where(
			and(
				eq(tenancies.organizationId, organizationId),
				eq(tenancies.status, 'active'),
				lte(tenancies.startDate, period)
			)
		);
	let created = 0;
	for (const tenancy of active) {
		if (tenancy.endDate && tenancy.endDate < period) continue;
		const dueDate = `${period.slice(0, 8)}${String(tenancy.dueDay).padStart(2, '0')}`;
		const inserted = await db
			.insert(rentCharges)
			.values({
				tenancyId: tenancy.id,
				period,
				dueDate,
				rentAmount: tenancy.monthlyRent,
				totalDue: tenancy.monthlyRent
			})
			.onConflictDoNothing()
			.returning({ id: rentCharges.id });
		created += inserted.length;
	}
	return { created, eligible: active.length, period };
}
