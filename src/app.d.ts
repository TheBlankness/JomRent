// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			session: {
				session: {
					id: string;
					userId: string;
					expiresAt: string | Date;
					activeOrganizationId?: string | null;
				};
				user: AuthUser;
			} | null;
			user: AuthUser | null;
			profile: {
				userId: string;
				displayName: string;
				phone: string | null;
				phoneVerified: boolean;
				referredBy: string | null;
				locale: string;
				onboardingCompleted: boolean;
				createdAt: Date;
				updatedAt: Date;
			} | null;
			roles: Array<'landlord' | 'staff' | 'tenant' | 'super_admin'>;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

type AuthUser = {
	id: string;
	name: string;
	email: string;
	emailVerified: boolean;
	phoneNumber?: string | null;
	phoneNumberVerified?: boolean | null;
	image?: string | null;
};

export {};
