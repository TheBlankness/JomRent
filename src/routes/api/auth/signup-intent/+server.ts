import { json } from '@sveltejs/kit';
import { and, eq, gt, isNotNull, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import { normalizePhone } from '$lib/phone';
import { hashToken } from '$lib/server/crypto';
import { db } from '$lib/server/db';
import { referralCodes, referrals, tenantInvitations } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

const input = z
	.object({
		phone: z.string().trim(),
		referralCode: z.string().trim().max(80).optional(),
		invitationToken: z.string().trim().max(300).optional()
	})
	.refine((value) => Boolean(value.referralCode) !== Boolean(value.invitationToken), {
		message: 'Enter a referral code or use a tenancy invitation.'
	});

export const POST: RequestHandler = async ({ request }) => {
	const parsed = input.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ message: parsed.error.issues[0].message }, { status: 400 });

	const phone = normalizePhone(parsed.data.phone);
	if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
		return json(
			{ message: 'Enter a valid WhatsApp number including country code.' },
			{ status: 400 }
		);
	}

	if (parsed.data.invitationToken) {
		const tokenHash = await hashToken(parsed.data.invitationToken);
		const invite = await db
			.select({ id: tenantInvitations.id })
			.from(tenantInvitations)
			.where(
				and(
					eq(tenantInvitations.tokenHash, tokenHash),
					eq(tenantInvitations.phone, phone),
					eq(tenantInvitations.status, 'pending'),
					gt(tenantInvitations.expiresAt, new Date())
				)
			)
			.limit(1);
		if (!invite[0])
			return json(
				{ message: 'This tenancy invitation is not valid for that number.' },
				{ status: 403 }
			);
		return json({ phone, role: 'tenant' });
	}

	const code = parsed.data.referralCode!.toUpperCase();
	const referral = await db
		.select({
			ownerUserId: referralCodes.ownerUserId,
			role: referralCodes.role,
			maxUses: referralCodes.maxUses
		})
		.from(referralCodes)
		.where(
			and(
				eq(referralCodes.code, code),
				eq(referralCodes.isActive, true),
				or(isNull(referralCodes.expiresAt), gt(referralCodes.expiresAt, new Date()))
			)
		)
		.limit(1);

	if (!referral[0])
		return json({ message: 'This referral code is invalid or has expired.' }, { status: 403 });

	if (referral[0].maxUses) {
		const prior = await db
			.select({ id: referrals.id })
			.from(referrals)
			.where(
				and(eq(referrals.referrerId, referral[0].ownerUserId), isNotNull(referrals.referredUserId))
			);
		if (prior.length >= referral[0].maxUses) {
			return json({ message: 'This referral code has reached its signup limit.' }, { status: 403 });
		}
	}

	await db
		.insert(referrals)
		.values({ referrerId: referral[0].ownerUserId, referredPhone: phone })
		.onConflictDoUpdate({
			target: referrals.referredPhone,
			setWhere: isNull(referrals.referredUserId),
			set: {
				referrerId: referral[0].ownerUserId,
				referredUserId: null,
				claimedAt: null
			}
		});

	return json({ phone, role: referral[0].role });
};
