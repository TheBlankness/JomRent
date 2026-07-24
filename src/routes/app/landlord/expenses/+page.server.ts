import { fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { expenses, properties } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const [costs, propertyRows] = await Promise.all([
		db
			.select({
				id: expenses.id,
				category: expenses.category,
				amount: expenses.amount,
				incurredOn: expenses.incurredOn,
				vendor: expenses.vendor,
				description: expenses.description,
				receiptUrl: expenses.receiptUrl,
				propertyName: properties.name
			})
			.from(expenses)
			.leftJoin(properties, eq(properties.id, expenses.propertyId))
			.where(eq(expenses.organizationId, access.organizationId))
			.orderBy(desc(expenses.incurredOn))
			.limit(100),
		db
			.select({ id: properties.id, name: properties.name })
			.from(properties)
			.where(eq(properties.organizationId, access.organizationId))
	]);
	return { access, costs, properties: propertyRows };
};
const input = z.object({
	propertyId: z.string().uuid().optional().or(z.literal('')),
	category: z.enum([
		'assessment-tax',
		'quit-rent',
		'maintenance-fee',
		'sinking-fund',
		'repair',
		'damage',
		'utilities',
		'insurance',
		'other'
	]),
	amount: z.coerce.number().positive(),
	incurredOn: z.string().date(),
	vendor: z.string().trim().max(120).optional(),
	description: z.string().trim().min(2).max(500),
	receiptUrl: z.string().trim().url().optional().or(z.literal(''))
});
export const actions: Actions = {
	create: async ({ request, locals }) => {
		const { user, access } = await requireOrganizationAccess(locals, 'finance');
		const parsed = input.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please check the expense details.' });
		if (parsed.data.propertyId) {
			const owned = await db
				.select({ id: properties.id })
				.from(properties)
				.where(
					and(
						eq(properties.id, parsed.data.propertyId),
						eq(properties.organizationId, access.organizationId)
					)
				)
				.limit(1);
			if (!owned[0]) return fail(403, { message: 'Property not found.' });
		}
		await db.insert(expenses).values({
			organizationId: access.organizationId,
			propertyId: parsed.data.propertyId || null,
			category: parsed.data.category,
			amount: String(parsed.data.amount),
			incurredOn: parsed.data.incurredOn,
			vendor: parsed.data.vendor || null,
			description: parsed.data.description,
			receiptUrl: parsed.data.receiptUrl || null,
			createdBy: user.id
		});
		return { success: true, message: 'Expense recorded.' };
	}
};
