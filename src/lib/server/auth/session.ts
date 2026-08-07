import { NEON_AUTH_BASE_URL } from '$env/static/private';
import { authEmailToPhone } from '$lib/phone';

export type AuthUser = {
	id: string;
	name: string;
	email: string;
	emailVerified: boolean;
	phoneNumber?: string | null;
	phoneNumberVerified?: boolean | null;
	image?: string | null;
};

export type AuthSession = {
	session: {
		id: string;
		userId: string;
		expiresAt: string | Date;
		activeOrganizationId?: string | null;
	};
	user: AuthUser;
};

export async function getAuthSession(
	cookieHeader: string | null,
	fetcher: typeof fetch = fetch
): Promise<AuthSession | null> {
	if (!cookieHeader) return null;

	try {
		const response = await fetcher(`${NEON_AUTH_BASE_URL}/get-session`, {
			headers: {
				accept: 'application/json',
				cookie: cookieHeader
			}
		});

		if (!response.ok) return null;
		const payload = (await response.json()) as AuthSession | null;
		if (!payload?.user?.id || !payload.session?.id) return null;
		const identityPhone = authEmailToPhone(payload.user.email);
		if (identityPhone) {
			payload.user = {
				...payload.user,
				phoneNumber: identityPhone,
				phoneNumberVerified: true
			};
		}
		return payload;
	} catch {
		return null;
	}
}
