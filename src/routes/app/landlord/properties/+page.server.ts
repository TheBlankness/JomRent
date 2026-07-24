import { fail } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { properties, units } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

const propertyInput = z.object({
	name: z.string().trim().min(2).max(120),
	propertyType: z.string().trim().min(2).max(40),
	addressLine1: z.string().trim().min(3).max(180),
	city: z.string().trim().min(2).max(80),
	state: z.string().trim().min(2).max(80),
	postcode: z.string().trim().min(4).max(10)
});
const unitInput = z.object({
	propertyId: z.string().uuid(),
	label: z.string().trim().min(1).max(50),
	bedrooms: z.coerce.number().int().min(0).max(20),
	bathrooms: z.coerce.number().min(0).max(20),
	monthlyRent: z.coerce.number().min(0),
	securityDeposit: z.coerce.number().min(0)
});

export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals);
	const result = await db.execute<{
		id: string;
		name: string;
		property_type: string;
		address: string;
		status: string;
		units: unknown[];
	}>(sql`
		SELECT p.id, p.name, p.property_type,
		       concat_ws(', ', p.address_line_1, p.city, p.state, p.postcode) AS address,
		       p.status,
		       COALESCE(json_agg(json_build_object('id',u.id,'label',u.label,'status',u.status,'monthlyRent',u.monthly_rent,'bedrooms',u.bedrooms) ORDER BY u.label) FILTER (WHERE u.id IS NOT NULL), '[]') AS units
		FROM properties p LEFT JOIN units u ON u.property_id = p.id
		WHERE p.organization_id = ${access.organizationId}
		GROUP BY p.id ORDER BY p.created_at DESC
	`);
	return { access, properties: result.rows };
};

export const actions: Actions = {
	createProperty: async ({ request, locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'records');
		const parsed = propertyInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please complete all property fields.' });
		await db.insert(properties).values({ organizationId: access.organizationId, ...parsed.data });
		return { success: true, message: 'Property added.' };
	},
	createUnit: async ({ request, locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'records');
		const parsed = unitInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Please check the unit details.' });
		const owner = await db
			.select({ id: properties.id })
			.from(properties)
			.where(
				and(
					eq(properties.id, parsed.data.propertyId),
					eq(properties.organizationId, access.organizationId)
				)
			)
			.limit(1);
		if (!owner[0]) return fail(403, { message: 'Property not found.' });
		await db.insert(units).values({
			...parsed.data,
			bathrooms: String(parsed.data.bathrooms),
			monthlyRent: String(parsed.data.monthlyRent),
			securityDeposit: String(parsed.data.securityDeposit)
		});
		return { success: true, message: 'Unit added.' };
	}
};
