import { browser } from '$app/environment';
import { createAuthClient } from '@neondatabase/neon-js/auth';

let client: ReturnType<typeof createAuthClient> | undefined;

export function getAuthClient() {
	if (!browser) throw new Error('The Neon Auth client is only available in the browser.');
	client ??= createAuthClient(`${window.location.origin}/api/auth`);
	return client;
}

export function getAuthErrorMessage(error: unknown, fallback: string) {
	if (!error || typeof error !== 'object' || !('message' in error)) return fallback;
	const message = error.message;
	return typeof message === 'string' && message !== 'HTTP 400' ? message : fallback;
}
