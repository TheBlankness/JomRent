import { requireCron } from '$lib/server/jobs';
import { dispatchQueuedNotifications } from '$lib/server/notifications';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ request }) => {
	requireCron(request);
	return Response.json({ ok: true, ...(await dispatchQueuedNotifications()) });
};
