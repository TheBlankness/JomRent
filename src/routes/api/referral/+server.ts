import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { validateReferralCode, createUserReferralCode, createOrGetReferralCode, getUserReferralStats, generateRandomCode } from '$lib/server/referrals';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const { code, userId, action } = body; // 'validate', 'generate'

		if (action === 'generate') {
			// Generate a new referral code for logged-in user
			if (!userId || typeof userId !== 'string') {
				return json({ error: 'User ID required' }, { status: 400 });
			}

			const refCode = await createOrGetReferralCode(userId);

			return json({
				success: true,
				code: refCode,
				message: 'Your referral code is ready!'
			});
		}

		if (action === 'validate') {
			// Validate a referral code provided during sign-up
			if (!code || typeof code !== 'string') {
				return json({ error: 'Referral code required' }, { status: 400 });
			}

			const validCode = await validateReferralCode(code.trim().toUpperCase());

			if (!validCode) {
				return json({ 
					valid: false,
					error: 'Invalid referral code. Please check and try again.'
				}, { status: 400 });
			}

			return json({ 
				valid: true, 
				referrerId: validCode.ownerId,
				code: validCode.code,
				message: 'Referral code verified successfully!'
			});
		}

		// Default action if neither specified
		return json({ error: 'Invalid action. Use "validate" or "generate".' }, { status: 400 });

	} catch (error: any) {
		console.error('Referral API error:', error);
		return json({ 
			error: 'Server error processing request',
			details: process.env.NODE_ENV === 'development' ? error.message : undefined
		}, { status: 500 });
	}
};

export const GET: RequestHandler = async ({ url, locals }) => {
	try {
		const action = url.searchParams.get('action');
		const userId = locals.user?.id; // Assuming you have auth in locals

		if (action === 'my-code' && userId) {
			// Get current user's referral code
			const refCode = await createOrGetReferralCode(userId);
			return json({ 
				success: true,
				code: refCode,
				signupUrl: `${url.origin}/auth/sign-up?ref=${refCode}`
			});
		}

		if (action === 'stats' && userId) {
			// Get user's referral statistics
			const stats = await getUserReferralStats(userId);
			return json(stats || { totalReferred: 0, activeReferred: 0 });
		}

		return json({ error: 'Invalid GET action. Use "my-code" or "stats".' }, { status: 400 });

	} catch (error: any) {
		console.error('Referral API GET error:', error);
		return json({ 
			error: 'Server error processing request',
			details: process.env.NODE_ENV === 'development' ? error.message : undefined
		}, { status: 500 });
	}
};
