import { redirect } from '@sveltejs/kit';
import { getOrganizationAccess, requireUser } from '$lib/server/auth/guards';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const user = requireUser(locals, `/auth/sign-in?next=${encodeURIComponent(url.pathname)}`);
	if (!locals.profile?.onboardingCompleted) throw redirect(303, '/onboarding');
	const organization = locals.roles.some((role) => role === 'landlord' || role === 'staff')
		? await getOrganizationAccess(user.id)
		: null;
	return { user, profile: locals.profile, roles: locals.roles, organization };
};
