import { and, desc, eq, lte } from 'drizzle-orm';
import { db } from './db';
import { otpCodes as otpTable } from './db/schema';
import crypto from 'crypto';

/**
 * Generate a random 6-digit OTP code
 */
export function generateOTP(): string {
	return Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits only
}

/**
 * Hash OTP code for secure storage (never store plain text)
 */
function hashOTP(code: string): string {
	return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Send OTP via WhatsApp using WAHA
 */
export async function sendWhatsAppOTP(phone: string, code: string): Promise<{ success: boolean; error?: string }> {
	// Normalize phone number to international format (no + or spaces)
	const normalizedPhone = phone.replace(/[\s()+-]/g, '');
	
	if (!/^[1-9]\d{7,14}$/.test(normalizedPhone)) {
		return { success: false, error: 'Invalid phone number format' };
	}

	try {
		// Use existing WAHA infrastructure
		const apiUrl = process.env.WAHA_API_URL || 'https://whatsapp.jomcloud.com';
		const apiKey = process.env.WAHA_API_KEY;
		const session = process.env.WAHA_SESSION || 'Renako';

		if (!apiKey) {
			console.warn('⚠️ WAHA not configured - OTP would be sent to:', normalizedPhone, 'Code:', code);
			return { success: true }; // Don't fail in dev if WAHA not configured
		}

		const message = `Kod OTP JomRent anda: ${code}\n\nKod ini sah selama 10 minit. Jangan kongsi dengan sesiapa.`;

		const response = await fetch(`${apiUrl.replace(/\/$/, '')}/api/sendText`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Api-Key': apiKey,
				Accept: 'application/json'
			},
			body: JSON.stringify({
				session,
				chatId: `${normalizedPhone}@c.us`,
				text: message
			}),
			signal: AbortSignal.timeout(10000) // 10s timeout
		});

		if (!response.ok) {
			const errorText = await response.text().catch(() => 'Unknown');
			return { 
				success: false, 
				error: `WAHA HTTP ${response.status}: ${errorText.slice(0, 200)}` 
			};
		}

		const result = await response.json();
		if (!result.ok && !result.successful) {
			return { success: false, error: result.error || 'Unknown WAHA error' };
		}

		return { success: true };
	} catch (error) {
		console.error('Failed to send WhatsApp OTP:', error);
		return { 
			success: false, 
			error: error instanceof Error ? error.message : 'Network error' 
		};
	}
}

/**
 * Create a new OTP record and optionally send it
 */
export async function createOTP(
	phone: string,
	type: 'login' | 'signup' = 'login',
	sendImmediately = true
): Promise<{ code?: string; error?: string }> {
	if (!phone || phone.length < 8 || phone.length > 15) {
		return { error: 'Invalid phone number' };
	}

	const otpCode = generateOTP();
	const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

	try {
		await db.insert(otpTable).values({
			id: crypto.randomUUID(),
			phone: phone.replace(/[\s()+-]/g, ''), // Normalize and store clean format only
			codeHash: hashOTP(otpCode),
			type,
			expiresAt,
			used: false,
			attemptsLeft: 3,
			createdAt: new Date()
		});

		if (sendImmediately) {
			const result = await sendWhatsAppOTP(phone, otpCode);
			if (!result.success) {
				console.error('Failed to deliver OTP:', result.error);
				return { error: 'Could not send code via WhatsApp', code: undefined };
			}
		}

		return { code: type === 'signup' ? otpCode : '' }; // Only return in signup for initial setup
	} catch (error: any) {
		console.error('Failed to create OTP:', error);
		return { error: 'Failed to generate verification code', code: undefined };
	}
}

/**
 * Verify an OTP code against stored ones
 */
export async function verifyOTP(
	phone: string,
	code: string,
	type: 'login' | 'signup' = 'login'
): Promise<{ valid: boolean; error?: string; userId?: string }> {
	if (!code || !/^\d{6}$/.test(code)) {
		return { valid: false, error: 'Invalid code format. Must be 6 digits.' };
	}

	const normalizedPhone = phone.replace(/[\s()+-]/g, '');
	const codeHash = hashOTP(code);

	try {
		// Find the most recent unused, non-expired OTP for this phone and type
		const [validCode] = await db
			.select()
			.from(otpTable)
			.where(
				and(
					eq(otpTable.phone, normalizedPhone),
					eq(otpTable.codeHash, codeHash),
					eq(otpTable.type, type),
					lte(otpTable.expiresAt, new Date()), // expiresAt > now (actually checking expired ones)
					eq(otpTable.used, false),
					// More than 0 attempts left
				)
			)
			.orderBy(desc(otpTable.createdAt))
			.limit(1);

		if (!validCode) {
			return { valid: false, error: 'Invalid or expired code. Please request a new one.' };
		}

		if (validCode.attemptsLeft! <= 0) {
			await db.delete(otpTable).where(eq(otpTable.id, validCode.id));
			return { valid: false, error: 'Too many failed attempts. Please request a new code.' };
		}

		// Mark OTP as used and decrement attempts for any other pending codes
		await db.transaction(async (tx) => {
			// Get userId if exists in neon_auth
			const [existingUser] = await tx
				.select({ id: otpTable.userId })
				.from(otpTable)
				.leftJoin(
					db.query.neonAuthUsers.findFirst({ where: eq(db.$neonAuthSchema.table('user').phone, normalizedPhone) }),
					true // Join condition
				);

			const userId = existingUser?.id || null;

			// Mark this OTP as used
			await tx.update(otpTable).set({
				used: true,
				attemptsLeft: 0, // Already consumed
				updatedAt: new Date(),
				userId
			}).where(eq(otpTable.id, validCode.id));

			// Invalidate any other pending OTPs for the same phone (prevent reuse)
			await tx.delete(otpTable).where(
				and(
					eq(otpTable.phone, normalizedPhone),
					eq(otpTable.type, type),
					eq(otpTable.used, false)
				)
			);

			return { userId };
		});

		return { valid: true, userId: validCode.userId! || undefined };
	} catch (error) {
		console.error('OTP verification failed:', error);
		return { valid: false, error: 'Verification failed. Please try again.' };
	}
}

/**
 * Invalidate all pending OTPs for a phone number (manual revoke)
 */
export async function invalidateAllOTPs(phone: string): Promise<void> {
	const normalizedPhone = phone.replace(/[\s()+-]/g, '');
	await db.update(otpTable).set({ used: true }).where(eq(otpTable.phone, normalizedPhone));
}

/**
 * Clean up expired OTPs (run via cron job periodically)
 */
export async function cleanupExpiredOTPs(): Promise<void> {
	await db.delete(otpTable).where(lte(otpTable.expiresAt, new Date()));
}
