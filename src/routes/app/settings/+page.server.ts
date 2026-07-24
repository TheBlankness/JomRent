import { fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireUser } from '$lib/server/auth/guards';
import { db } from '$lib/server/db';
import { notificationPreferences } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	const rows = await db
		.select()
		.from(notificationPreferences)
		.where(eq(notificationPreferences.userId, user.id))
		.limit(1);
	return {
		preferences: rows[0] ?? {
			userId: user.id,
			emailEnabled: true,
			whatsappEnabled: false,
			whatsappNumber: null,
			whatsappConsentAt: null
		}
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
	default: async ({ request, locals }) => {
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
	}
};
