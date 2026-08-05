import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createOTP } from '$lib/server/otp';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const { phone, type } = body;

		if (!phone || typeof phone !== 'string' || phone.trim().length < 8) {
			return json(
				{ error: 'Valid phone number is required (e.g., +60123456789 or 012-345-6789)' },
				{ status: 400 }
			);
		}

		if (!type || !['login', 'signup'].includes(type)) {
			return json({ error: 'Invalid type. Must be "login" or "signup"' }, { status: 400 });
		}

		console.log(`📱 Sending OTP to ${phone} for ${type}`);

		const result = await createOTP(phone.trim(), type as 'login' | 'signup', true);

		if (result.error) {
			return json({ success: false, error: result.error }, { status: 400 });
		}

		const response: { success: true; message: string; testCode?: string } = {
			success: true,
			message: 'OTP sent successfully to your WhatsApp!'
		};

		// Only return code in dev/test mode for signup flows (remove before production!)
		if (type === 'signup' && process.env.NODE_ENV !== 'production') {
			response.testCode = result.code || undefined;
			console.log(`⚠️ DEV MODE: OTP test code: ${result.code}`);
		}

		return json(response, { status: 200 });
	} catch (error: any) {
		console.error('Request OTP error:', error);
		const message = process.env.NODE_ENV === 'production' 
			? 'Failed to send verification code. Please try again.' 
			: `Server error: ${error.message}`;
		
		return json({ success: false, error: message }, { status: 500 });
	}
};
