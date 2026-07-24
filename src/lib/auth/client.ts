import { browser } from '$app/environment';
import { createAuthClient } from '@neondatabase/neon-js/auth';

let client: ReturnType<typeof createAuthClient> | undefined;

export function getAuthClient() {
	if (!browser) throw new Error('The Neon Auth client is only available in the browser.');
	client ??= createAuthClient(`${window.location.origin}/api/auth`);
	return client;
}
