import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.roles.includes('landlord') || locals.roles.includes('staff'))
		throw redirect(303, '/app/landlord');
	if (locals.roles.includes('tenant')) throw redirect(303, '/app/tenant');
	throw redirect(303, '/onboarding');
};
