import { env } from '$env/dynamic/private';
import { error } from '@sveltejs/kit';
export function requireCron(request: Request) {
	const expected = env.CRON_SECRET;
	if (!expected) throw error(503, 'CRON_SECRET is not configured.');
	if (request.headers.get('authorization') !== `Bearer ${expected}`)
		throw error(401, 'Unauthorized');
}
