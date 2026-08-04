import { eq, and, isNull, desc } from 'drizzle-orm';
import { db } from './db';
import { referralCodes, referrals } from './db/schema';
import crypto from 'crypto';

/**
 * Generate a unique referral code for a user.
 * Format: JOM-XXXXXX (where XXXXXX is 6 random alphanumeric chars)
 */
export async function createUserReferralCode(
	userId: string,
	customCode?: string
): Promise<string> {
	if (!userId || typeof userId !== 'string') {
		throw new Error('Valid user ID required');
	}

	const code = customCode || `JOM-${generateRandomCode(6)}`;

	try {
		await db.insert(referralCodes).values({
			id: crypto.randomUUID(),
			code,
			ownerId: userId,
		});

		return code;
	} catch (error: any) {
		if (error.code === '23505') {
			throw new Error('Referral code already exists. Please try a different one.');
		}
		throw error;
	}
}

/**
 * Generate a random alphanumeric code string
 */
export function generateRandomCode(length: number): string {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid confusing chars like I, 1, 0, O
	let result = '';
	for (let i = 0; i < length; i++) {
		result += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return result;
}

/**
 * Validate a referral code and return owner info if valid
 */
export async function validateReferralCode(code: string) {
	if (!code || typeof code !== 'string') {
		return null;
	}

	const result = await db
		.select()
		.from(referralCodes)
		.where(eq(referralCodes.code, code.trim().toUpperCase()))
		.limit(1);

	if (result.length === 0) {
		return null;
	}

	return result[0];
}

/**
 * Record a new referral when someone signs up with a referral code.
 * This should be called AFTER successful user creation to get their userId.
 */
export async function recordReferralUse(
	referrerUserId: string,
	referredEmail: string
): Promise<void> {
	await db.transaction(async (tx) => {
		const newId = crypto.randomUUID();

		await tx.insert(referrals).values({
			id: newId,
			referrerId: referrerUserId,
			referredEmail: referredEmail.toLowerCase().trim(),
			createdAt: new Date(),
		});
	});
}

/**
 * Link a user account to their referrer (optional but useful for tracking)
 */
export async function linkUserToReferrer(
	userEmail: string,
	referrerUserId: string
): Promise<void> {
	await db.transaction(async (tx) => {
		// Update referral record with new userId from email lookup
		const referredUserResult = await tx.query.neonAuthUsers().findFirst({
			where: eq(neonAuthUsers.email, userEmail.toLowerCase().trim()),
		});

		if (!referredUserResult) return; // User not found yet

		await tx.delete(referrals).where(
			and(eq(referrals.referrerId, referrerUserId), eq(referrals.referredEmail, userEmail))
		);

		await tx.insert(referrals).values({
			id: crypto.randomUUID(),
			referrerId: referrerUserId,
			referredEmail: userEmail.toLowerCase().trim(),
			referredUserId: referredUserResult.id,
			createdAt: new Date(),
			claimedAt: new Date(), // Mark as claimed since link exists
		});
	});
}

/**
 * Get referral statistics for a user (how many people they've invited)
 */
export async function getUserReferralStats(userId: string) {
	if (!userId) return null;

	// Count all referrals by this user
	const result = await db.$with('ref_stats').as(
		db
			.select({
				total: referrals.id,
				claimed: isNull(referrals.referredUserId).not('is').not().as('is_claimed'),
			})
			.from(referrals)
			.where(eq(referrals.referrerId, userId))
	);

	const stats = await db
		.select({
			totalReferred: db.count(),
			activeReferred: db
				.select()
				.from(result)
				.where(result.claimed)
				.then((r) => r.length),
		})
		.from(referrals)
		.where(eq(referrals.referrerId, userId));

	return stats[0] || { totalReferred: 0, activeReferred: 0 };
}

/**
 * Check if a user already has a referral code
 */
export async function getUserReferralCode(userId: string): Promise<string | null> {
	const result = await db
		.select()
		.from(referralCodes)
		.where(eq(referralCodes.ownerId, userId))
		.limit(1);

	return result.length > 0 ? result[0].code : null;
}

/**
 * Create or get user's referral code (idempotent)
 */
export async function createOrGetReferralCode(userId: string): Promise<string> {
	const existing = await getUserReferralCode(userId);
	if (existing) return existing;

	return createUserReferralCode(userId);
}

/**
 * Validate and claim a referral invitation sent to an email
 */
export async function validateAndRecordInvitation(
	code: string,
	referredEmail: string
): Promise<{ valid: boolean; referrerId?: string; alreadyUsed?: boolean }> {
	const codeInfo = await validateReferralCode(code);

	if (!codeInfo) {
		return { valid: false };
	}

	// Check if this email has already been referred by this referrer
	const existing = await db
		.select()
		.from(referrals)
		.where(
			and(eq(referrals.referrerId, codeInfo.ownerId), eq(referrals.referredEmail, referredEmail))
		);

	if (existing.length > 0 && existing[0].referredUserId !== null) {
		return { valid: true, referrerId: codeInfo.ownerId, alreadyUsed: true };
	}

	return { valid: true, referrerId: codeInfo.ownerId };
}
