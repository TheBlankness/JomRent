import type { Handle } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { userProfiles, userRoles } from '$lib/server/db/schema';
import { getAuthSession } from '$lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
	const session = await getAuthSession(event.request.headers.get('cookie'), event.fetch);
	event.locals.session = session;
	event.locals.user = session?.user ?? null;
	event.locals.profile = null;
	event.locals.roles = [];

	if (session?.user.id) {
		const [profiles, roles] = await Promise.all([
			db.select().from(userProfiles).where(eq(userProfiles.userId, session.user.id)).limit(1),
			db
				.select({ role: userRoles.role })
				.from(userRoles)
				.where(eq(userRoles.userId, session.user.id))
		]);
		event.locals.profile = profiles[0] ?? null;
		event.locals.roles = roles.map(({ role }) => role);
	}

	return resolve(event);
};
