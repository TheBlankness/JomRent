import { env } from '$env/dynamic/private';
import { json } from '@sveltejs/kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { authEmailToPhone, normalizePhone } from '$lib/phone';
import { verifyNeonAuthWebhook } from '$lib/server/neon-auth-webhook';
import { db } from '$lib/server/db';
import { jobRuns, referrals, tenantInvitations, userProfiles } from '$lib/server/db/schema';
import { WahaNotificationProvider } from '$lib/server/waha';
import type { RequestHandler } from './$types';

function field(data: Record<string, unknown> | undefined, name: string) {
	const value = data?.[name];
	return typeof value === 'string' ? value : '';
}

async function signupIsInvited(phone: string) {
	const [reservedReferral, tenancyInvite] = await Promise.all([
		db
			.select({ id: referrals.id })
			.from(referrals)
			.where(and(eq(referrals.referredPhone, phone), isNull(referrals.referredUserId)))
			.limit(1),
		db
			.select({ id: tenantInvitations.id })
			.from(tenantInvitations)
			.where(
				and(
					eq(tenantInvitations.phone, phone),
					eq(tenantInvitations.status, 'pending'),
					gt(tenantInvitations.expiresAt, new Date())
				)
			)
			.limit(1)
	]);
	return Boolean(reservedReferral[0] || tenancyInvite[0]);
}

export const POST: RequestHandler = async ({ request }) => {
	const rawBody = await request.text();
	const authUrl = env.NEON_AUTH_BASE_URL?.replace(/\/$/, '');
	const jwksUrl = env.NEON_AUTH_JWKS_URL || (authUrl ? `${authUrl}/.well-known/jwks.json` : '');
	if (!jwksUrl) return json({ error: 'Neon Auth is not configured.' }, { status: 503 });

	let event;
	try {
		event = await verifyNeonAuthWebhook(rawBody, request.headers, jwksUrl);
	} catch {
		return json({ error: 'Invalid webhook signature.' }, { status: 401 });
	}

	if (event.event_type === 'phone_number.verified') {
		const phone = normalizePhone(
			field(event.event_data, 'phone_number') || event.user?.phone_number || ''
		);
		if (event.user?.id && /^\+[1-9]\d{7,14}$/.test(phone)) {
			await db
				.update(userProfiles)
				.set({
					phone,
					phoneVerified: true,
					updatedAt: new Date()
				})
				.where(eq(userProfiles.userId, event.user.id));
		}
		return json({ success: true });
	}

	if (event.event_type === 'user.before_create') {
		const phone =
			authEmailToPhone(event.user?.email ?? '') || normalizePhone(event.user?.phone_number ?? '');
		const allowed = /^\+[1-9]\d{7,14}$/.test(phone) && (await signupIsInvited(phone));
		return allowed
			? json({ allowed: true })
			: json({
					allowed: false,
					error_message: 'A valid JomRent referral or tenancy invitation is required.',
					error_code: 'INVITATION_REQUIRED'
				});
	}

	if (event.event_type !== 'send.otp') return json({ success: true });
	const deliveryPreference = field(event.event_data, 'delivery_preference');
	if (deliveryPreference !== 'email' && deliveryPreference !== 'sms') {
		return json({ error: 'Only WhatsApp OTP delivery is supported.' }, { status: 400 });
	}

	const phone =
		deliveryPreference === 'email'
			? authEmailToPhone(event.user?.email ?? '')
			: normalizePhone(event.user?.phone_number ?? '');
	const code = field(event.event_data, 'otp_code');
	if (!/^\+[1-9]\d{7,14}$/.test(phone) || !/^\d{6}$/.test(code)) {
		return json({ error: 'Invalid phone OTP payload.' }, { status: 400 });
	}
	if (!env.WAHA_API_KEY)
		return json({ error: 'WhatsApp delivery is unavailable.' }, { status: 503 });

	const claimed = await db
		.insert(jobRuns)
		.values({
			jobName: 'neon-auth-send-otp',
			idempotencyKey: event.event_id,
			status: 'processing'
		})
		.onConflictDoNothing()
		.returning({ id: jobRuns.id });
	if (!claimed[0]) return json({ success: true });

	const provider = new WahaNotificationProvider({
		apiUrl: env.WAHA_API_URL ?? 'https://whatsapp.jomcloud.com',
		apiKey: env.WAHA_API_KEY,
		session: env.WAHA_SESSION ?? 'Renako'
	});
	const result = await provider.send({
		recipient: phone,
		template: 'auth-otp',
		payload: { code }
	});
	if (!result.accepted) {
		await db.delete(jobRuns).where(eq(jobRuns.id, claimed[0].id));
		console.error('Neon Auth WhatsApp OTP delivery failed:', result.error);
		return json({ error: 'WhatsApp delivery failed.' }, { status: 502 });
	}

	await db
		.update(jobRuns)
		.set({ status: 'succeeded', finishedAt: new Date() })
		.where(eq(jobRuns.id, claimed[0].id));
	return json({ success: true });
};
