import { NEON_AUTH_BASE_URL } from '$env/static/private';
import { fail, redirect } from '@sveltejs/kit';
import { createAuthClient } from '@neondatabase/neon-js/auth';
import { BetterAuthVanillaAdapter } from '@neondatabase/neon-js/auth/vanilla/adapters';
import { z } from 'zod';
import { db } from '$lib/server/db';
import {
	landlordOrganizations,
	notificationPreferences,
	organizationPermissions,
	tenantProfiles,
	userProfiles,
	userRoles
} from '$lib/server/db/schema';
import { requireUser } from '$lib/server/auth/guards';
import type { Actions, PageServerLoad } from './$types';

const baseProfile = z.object({
	displayName: z.string().trim().min(2).max(100),
	phone: z.string().trim().max(30).optional()
});

const tenantInput = baseProfile.extend({
	emergencyContactName: z.string().trim().max(100).optional(),
	emergencyContactPhone: z.string().trim().max(30).optional()
});

const landlordInput = baseProfile.extend({
	organizationName: z.string().trim().min(2).max(120),
	registrationNumber: z.string().trim().max(80).optional()
});

export const load: PageServerLoad = ({ locals, url }) => {
	const user = requireUser(
		locals,
		`/auth/sign-in?next=${encodeURIComponent(url.pathname + url.search)}`
	);
	if (locals.profile?.onboardingCompleted) throw redirect(303, '/app');
	return { user, suggestedRole: url.searchParams.get('role') === 'tenant' ? 'tenant' : 'landlord' };
};

async function saveProfile(userId: string, input: z.infer<typeof baseProfile>) {
	await db
		.insert(userProfiles)
		.values({
			userId,
			displayName: input.displayName,
			phone: input.phone || null,
			onboardingCompleted: true
		})
		.onConflictDoUpdate({
			target: userProfiles.userId,
			set: {
				displayName: input.displayName,
				phone: input.phone || null,
				onboardingCompleted: true,
				updatedAt: new Date()
			}
		});
	await db.insert(notificationPreferences).values({ userId }).onConflictDoNothing();
}

function requestAuth(request: Request, origin: string) {
	return createAuthClient(NEON_AUTH_BASE_URL, {
		adapter: BetterAuthVanillaAdapter({
			fetchOptions: {
				headers: {
					cookie: request.headers.get('cookie') ?? '',
					origin
				}
			}
		})
	});
}

export const actions: Actions = {
	tenant: async ({ request, locals }) => {
		const user = requireUser(locals);
		const form = Object.fromEntries(await request.formData());
		const parsed = tenantInput.safeParse(form);
		if (!parsed.success) return fail(400, { message: 'Please check your tenant details.' });

		await saveProfile(user.id, parsed.data);
		await db.insert(userRoles).values({ userId: user.id, role: 'tenant' }).onConflictDoNothing();
		await db
			.insert(tenantProfiles)
			.values({
				userId: user.id,
				emergencyContactName: parsed.data.emergencyContactName || null,
				emergencyContactPhone: parsed.data.emergencyContactPhone || null
			})
			.onConflictDoUpdate({
				target: tenantProfiles.userId,
				set: {
					emergencyContactName: parsed.data.emergencyContactName || null,
					emergencyContactPhone: parsed.data.emergencyContactPhone || null,
					updatedAt: new Date()
				}
			});
		throw redirect(303, '/app/tenant');
	},
	landlord: async ({ request, locals, url }) => {
		const user = requireUser(locals);
		const form = Object.fromEntries(await request.formData());
		const parsed = landlordInput.safeParse(form);
		if (!parsed.success) return fail(400, { message: 'Please check your organization details.' });

		const slug = `${parsed.data.organizationName
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/(^-|-$)/g, '')}-${crypto.randomUUID().slice(0, 6)}`;
		const auth = requestAuth(request, url.origin);
		const organization = await auth.organization.create({
			name: parsed.data.organizationName,
			slug
		});
		if (organization.error || !organization.data?.id) {
			return fail(502, {
				message: organization.error?.message ?? 'Could not create the organization.'
			});
		}

		await saveProfile(user.id, parsed.data);
		await db.insert(userRoles).values({ userId: user.id, role: 'landlord' }).onConflictDoNothing();
		await db
			.insert(landlordOrganizations)
			.values({
				organizationId: organization.data.id,
				legalName: parsed.data.organizationName,
				registrationNumber: parsed.data.registrationNumber || null
			})
			.onConflictDoNothing();
		await db
			.insert(organizationPermissions)
			.values({
				organizationId: organization.data.id,
				userId: user.id,
				role: 'owner',
				permissions: ['*']
			})
			.onConflictDoNothing();
		throw redirect(303, '/app/landlord');
	}
};
