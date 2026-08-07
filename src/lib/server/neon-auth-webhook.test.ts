import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { verifyNeonAuthWebhook } from './neon-auth-webhook';

describe('Neon Auth webhook verification', () => {
	it('verifies Neons detached Ed25519 signature', async () => {
		const kid = crypto.randomUUID();
		const timestamp = String(Date.now());
		const rawBody = JSON.stringify({
			event_id: crypto.randomUUID(),
			event_type: 'send.otp',
			timestamp: new Date().toISOString(),
			event_data: { otp_code: '481516', delivery_preference: 'sms' }
		});
		const { publicKey, privateKey } = generateKeyPairSync('ed25519');
		const header = Buffer.from(JSON.stringify({ alg: 'EdDSA', kid })).toString('base64url');
		const body = Buffer.from(rawBody).toString('base64url');
		const timestampedBody = Buffer.from(`${timestamp}.${body}`).toString('base64url');
		const signature = sign(null, Buffer.from(`${header}.${timestampedBody}`), privateKey).toString(
			'base64url'
		);
		const headers = new Headers({
			'x-neon-signature': `${header}..${signature}`,
			'x-neon-signature-kid': kid,
			'x-neon-timestamp': timestamp
		});
		const jwk = publicKey.export({ format: 'jwk' });
		const fetcher = vi.fn().mockResolvedValue(Response.json({ keys: [{ ...jwk, kid }] }));

		await expect(
			verifyNeonAuthWebhook(rawBody, headers, 'https://auth.example.com/jwks', fetcher)
		).resolves.toMatchObject({ event_type: 'send.otp' });
	});

	it('rejects stale requests before fetching a signing key', async () => {
		const fetcher = vi.fn();
		const headers = new Headers({
			'x-neon-signature': 'header..signature',
			'x-neon-signature-kid': crypto.randomUUID(),
			'x-neon-timestamp': String(Date.now() - 6 * 60 * 1_000)
		});

		await expect(
			verifyNeonAuthWebhook('{}', headers, 'https://auth.example.com/jwks', fetcher)
		).rejects.toThrow('outside the accepted window');
		expect(fetcher).not.toHaveBeenCalled();
	});
});
