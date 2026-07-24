import { and, eq, lte, sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import { notificationPreferences, notificationQueue } from '$lib/server/db/schema';
import { WahaNotificationProvider } from '$lib/server/waha';

export type NotificationMessage = {
	channel: 'email' | 'whatsapp';
	recipient: string;
	template: string;
	payload: Record<string, unknown>;
};

export interface NotificationProvider {
	send(message: NotificationMessage): Promise<{ accepted: boolean; error?: string }>;
}

export class PlaceholderProvider implements NotificationProvider {
	constructor(private readonly name: string) {}
	async send() {
		return { accepted: false, error: `${this.name} provider is not configured` };
	}
}

export const notificationProviders: Record<'email' | 'whatsapp', NotificationProvider> = {
	email: new PlaceholderProvider('Email'),
	whatsapp: env.WAHA_API_KEY
		? new WahaNotificationProvider({
				apiUrl: env.WAHA_API_URL ?? 'https://whatsapp.jomcloud.com',
				apiKey: env.WAHA_API_KEY,
				session: env.WAHA_SESSION ?? 'Renako'
			})
		: new PlaceholderProvider('WhatsApp')
};

export async function dispatchQueuedNotifications(limit = 25) {
	const rows = await db
		.select()
		.from(notificationQueue)
		.where(
			and(eq(notificationQueue.status, 'queued'), lte(notificationQueue.scheduledFor, new Date()))
		)
		.limit(limit);
	let sent = 0;
	let failed = 0;
	for (const item of rows) {
		const [prefs, authUser] = await Promise.all([
			db
				.select()
				.from(notificationPreferences)
				.where(eq(notificationPreferences.userId, item.userId))
				.limit(1),
			db.execute<{ email: string }>(
				sql`SELECT email FROM neon_auth."user" WHERE id=${item.userId} LIMIT 1`
			)
		]);
		const channel = item.channel as 'email' | 'whatsapp';
		const allowed =
			channel === 'email' ? (prefs[0]?.emailEnabled ?? true) : (prefs[0]?.whatsappEnabled ?? false);
		if (!allowed) {
			await db
				.update(notificationQueue)
				.set({
					status: 'cancelled',
					lastError: 'User has not consented to this channel',
					updatedAt: new Date()
				})
				.where(eq(notificationQueue.id, item.id));
			continue;
		}
		const recipient =
			channel === 'whatsapp' ? (prefs[0]?.whatsappNumber ?? '') : (authUser.rows[0]?.email ?? '');
		const result = await notificationProviders[channel].send({
			channel,
			recipient,
			template: item.template,
			payload: item.payload
		});
		await db
			.update(notificationQueue)
			.set({
				status: result.accepted ? 'sent' : 'failed',
				attempts: item.attempts + 1,
				lastError: result.error ?? null,
				sentAt: result.accepted ? new Date() : null,
				updatedAt: new Date()
			})
			.where(eq(notificationQueue.id, item.id));
		result.accepted ? sent++ : failed++;
	}
	return { processed: rows.length, sent, failed };
}
