import { fail, redirect } from '@sveltejs/kit';
import { requireOrganizationAccess } from '$lib/server/auth/guards';
import { createTenancy, listAvailableUnits } from '$lib/server/tenancies';
import { tenancyInput } from '$lib/tenancy';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { access } = await requireOrganizationAccess(locals, 'records');
	return { units: await listAvailableUnits(access.organizationId) };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const { access } = await requireOrganizationAccess(locals, 'records');
		const values = Object.fromEntries(await request.formData());
		const parsed = tenancyInput.safeParse(values);
		if (!parsed.success) {
			return fail(400, {
				message: parsed.error.issues[0]?.message ?? 'Please check the tenancy terms.',
				values
			});
		}
		const result = await createTenancy(access.organizationId, parsed.data);
		if (!result.ok) return fail(result.status, { message: result.message, values });
		throw redirect(303, '/app/landlord/tenancies?created=1');
	}
};
