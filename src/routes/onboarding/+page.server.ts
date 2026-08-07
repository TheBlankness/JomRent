import { NEON_AUTH_BASE_URL } from '$env/static/private';
import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { createAuthClient } from '@neondatabase/neon-js/auth';
import { BetterAuthVanillaAdapter } from '@neondatabase/neon-js/auth/vanilla/adapters';
import { z } from 'zod';
import { normalizePhone } from '$lib/phone';
import { db } from '$lib/server/db';
import {
	landlordOrganizations,
	notificationPreferences,
	organizationPermissions,
	referralCodes,
	referrals,
	tenantProfiles,
	userProfiles,
	userRoles
} from '$lib/server/db/schema';
import { requireUser } from '$lib/server/auth/guards';
import type { Actions, PageServerLoad } from './$types';

const baseProfile = z.object({
	displayName: z.string().trim().min(2).max(100)
});

const tenantInput = baseProfile.extend({
	emergencyContactName: z.string().trim().max(100).optional(),
	emergencyContactPhone: z.string().trim().max(30).optional()
});

const landlordInput = baseProfile.extend({
	organizationName: z.string().trim().min(2).max(120),
	registrationNumber: z.string().trim().max(80).optional()
});

async function requiredReferral(user: { phoneNumber?: string | null }, code: string | null) {
	const phone = normalizePhone(user.phoneNumber ?? '');
	if (!phone || !code) throw error(403, 'A valid referral link is required to join JomRent.');

	const rows = await db
		.select({
			referrerId: referrals.referrerId,
			role: referralCodes.role
		})
		.from(referrals)
		.innerJoin(referralCodes, eq(referralCodes.ownerUserId, referrals.referrerId))
		.where(
			and(
				eq(referrals.referredPhone, phone),
				eq(referralCodes.code, code.toUpperCase()),
				eq(referralCodes.isActive, true),
				or(isNull(referralCodes.expiresAt), gt(referralCodes.expiresAt, new Date()))
			)
		)
		.limit(1);
	if (!rows[0]) throw error(403, 'This referral is no longer valid.');
	if (rows[0].role !== 'landlord' && rows[0].role !== 'tenant') {
		throw error(403, 'This referral needs an organization invitation.');
	}
	return { ...rows[0], phone };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUser(
		locals,
		`/auth/sign-in?next=${encodeURIComponent(url.pathname + url.search)}`
	);
	if (locals.profile?.onboardingCompleted) throw redirect(303, '/app');
	const referral = await requiredReferral(user, url.searchParams.get('ref'));
	return { user, suggestedRole: referral.role, phone: referral.phone };
};

async function saveProfile(
	userId: string,
	input: z.infer<typeof baseProfile>,
	referral: Awaited<ReturnType<typeof requiredReferral>>
) {
	await db
		.insert(userProfiles)
		.values({
			userId,
			displayName: input.displayName,
			phone: referral.phone,
			phoneVerified: true,
			referredBy: referral.referrerId,
			onboardingCompleted: true
		})
		.onConflictDoUpdate({
			target: userProfiles.userId,
			set: {
				displayName: input.displayName,
				phone: referral.phone,
				phoneVerified: true,
				referredBy: referral.referrerId,
				onboardingCompleted: true,
				updatedAt: new Date()
			}
		});
	await db.insert(notificationPreferences).values({ userId }).onConflictDoNothing();
	await db
		.update(referrals)
		.set({ referredUserId: userId, claimedAt: new Date() })
		.where(
			and(
				eq(referrals.referredPhone, referral.phone),
				eq(referrals.referrerId, referral.referrerId)
			)
		);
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
	tenant: async ({ request, locals, url }) => {
		const user = requireUser(locals);
		const referral = await requiredReferral(user, url.searchParams.get('ref'));
		if (referral.role !== 'tenant') return fail(403, { message: 'This is not a tenant referral.' });
		const form = Object.fromEntries(await request.formData());
		const parsed = tenantInput.safeParse(form);
		if (!parsed.success) return fail(400, { message: 'Please check your tenant details.' });

		await saveProfile(user.id, parsed.data, referral);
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
		const referral = await requiredReferral(user, url.searchParams.get('ref'));
		if (referral.role !== 'landlord')
			return fail(403, { message: 'This is not a landlord referral.' });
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

		await saveProfile(user.id, parsed.data, referral);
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
