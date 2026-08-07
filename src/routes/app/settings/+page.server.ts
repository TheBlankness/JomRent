import { fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireUser } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { notificationPreferences, referralCodes } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUser(locals);
	const [preferenceRows, referralRows] = await Promise.all([
		db
			.select()
			.from(notificationPreferences)
			.where(eq(notificationPreferences.userId, user.id))
			.limit(1),
		db
			.select({ code: referralCodes.code, role: referralCodes.role })
			.from(referralCodes)
			.where(eq(referralCodes.ownerUserId, user.id))
			.limit(1)
	]);
	const referral = referralRows[0] ?? null;
	return {
		preferences: preferenceRows[0] ?? {
			userId: user.id,
			emailEnabled: true,
			whatsappEnabled: false,
			whatsappNumber: null,
			whatsappConsentAt: null
		},
		referral: referral
			? { ...referral, url: `${url.origin}/auth/sign-up?ref=${encodeURIComponent(referral.code)}` }
			: null,
		canRefer: locals.roles.includes('landlord') || locals.roles.includes('tenant')
	};
};

const input = z
	.object({
		emailEnabled: z.boolean(),
		whatsappEnabled: z.boolean(),
		whatsappNumber: z.string().trim().max(30)
	})
	.superRefine((value, context) => {
		if (value.whatsappEnabled && !/^\+?[1-9]\d{7,14}$/.test(value.whatsappNumber)) {
			context.addIssue({
				code: 'custom',
				path: ['whatsappNumber'],
				message: 'Enter a valid WhatsApp number including country code.'
			});
		}
	});

export const actions: Actions = {
	preferences: async ({ request, locals }) => {
		const user = requireUser(locals);
		const form = await request.formData();
		const parsed = input.safeParse({
			emailEnabled: form.has('emailEnabled'),
			whatsappEnabled: form.has('whatsappEnabled'),
			whatsappNumber: String(form.get('whatsappNumber') ?? '')
		});
		if (!parsed.success) return fail(400, { message: parsed.error.issues[0].message });
		const values = {
			emailEnabled: parsed.data.emailEnabled,
			whatsappEnabled: parsed.data.whatsappEnabled,
			whatsappNumber: parsed.data.whatsappNumber || null,
			whatsappConsentAt: parsed.data.whatsappEnabled ? new Date() : null,
			updatedAt: new Date()
		};
		await db
			.insert(notificationPreferences)
			.values({ userId: user.id, ...values })
			.onConflictDoUpdate({ target: notificationPreferences.userId, set: values });
		return { success: true, message: 'Notification preferences saved.' };
	},
	createReferral: async ({ locals }) => {
		const user = requireUser(locals);
		const role = locals.roles.includes('landlord')
			? 'landlord'
			: locals.roles.includes('tenant')
				? 'tenant'
				: null;
		if (!role) return fail(403, { message: 'Your account cannot create referral links.' });
		const existing = await db
			.select({ code: referralCodes.code })
			.from(referralCodes)
			.where(eq(referralCodes.ownerUserId, user.id))
			.limit(1);
		if (!existing[0]) {
			const code = crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
			await db.insert(referralCodes).values({ code, ownerUserId: user.id, role });
		}
		return { success: true, message: 'Your referral link is ready.' };
	}
};
