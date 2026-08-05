import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyOTP, cleanupExpiredOTPs } from '$lib/server/otp';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const { phone, code, type } = body;

		if (!phone || !code || typeof code !== 'string' || code.length !== 6) {
			return json(
				{ error: 'Phone number and 6-digit verification code are required.' },
				{ status: 400 }
			);
		}

		if (!type || !['login', 'signup'].includes(type)) {
			return json({ error: 'Invalid type. Must be "login" or "signup"' }, { status: 400 });
		}

		const result = await verifyOTP(phone, code, type as 'login' | 'signup');

		if (!result.valid) {
			return json({ success: false, error: result.error || 'Verification failed' }, { status: 400 });
		}

		// Cleanup expired OTPs periodically (every 10th request or when threshold reached)
		if (Math.random() < 0.1) {
			await cleanupExpiredOTPs();
		}

		return json({ 
			success: true, 
			message: 'Phone verified successfully!',
			userId: result.userId // May be null for new signups
		}, { status: 200 });
	} catch (error: any) {
		console.error('Verify OTP error:', error);
		const message = process.env.NODE_ENV === 'production' 
			? 'Verification failed. Please try again.' 
			: `Server error: ${error.message}`;
		
		return json({ success: false, error: message }, { status: 500 });
	}
};

// Helper function - underscore prefix makes this SvelteKit-compatible (private server-only code)
export async function _doesPhoneExist(phone: string): Promise<boolean> {
	const normalizedPhone = phone.replace(/[\s()+-]/g, '');
	
	try {
		// Query neon_auth.users table for existing phone (requires schema access)
		// This is a simplified approach - actual implementation needs proper Neon Auth integration
		return false; // Placeholder - implement based on your Neon Auth setup
	} catch (error) {
		console.error('Phone existence check failed:', error);
		return false;
	}
}
