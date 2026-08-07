import { createPublicKey, verify } from 'node:crypto';

export type NeonAuthWebhookEnvelope = {
	event_id: string;
	event_type: string;
	timestamp: string;
	user?: {
		id?: string;
		email?: string;
		phone_number?: string;
		phone_number_verified?: boolean;
	};
	event_data?: Record<string, unknown>;
};

type Jwk = JsonWebKey & { kid?: string };

const keyCache = new Map<string, Jwk>();

async function getJwk(kid: string, jwksUrl: string, fetcher: typeof fetch) {
	const cached = keyCache.get(kid);
	if (cached) return cached;

	const response = await fetcher(jwksUrl, { signal: AbortSignal.timeout(4_000) });
	if (!response.ok) throw new Error('Unable to fetch Neon Auth signing keys');
	const body = (await response.json()) as { keys?: Jwk[] };
	for (const key of body.keys ?? []) {
		if (key.kid) keyCache.set(key.kid, key);
	}
	const key = keyCache.get(kid);
	if (!key) throw new Error('Unknown Neon Auth signing key');
	return key;
}

export async function verifyNeonAuthWebhook(
	rawBody: string,
	headers: Headers,
	jwksUrl: string,
	fetcher: typeof fetch = fetch
): Promise<NeonAuthWebhookEnvelope> {
	const signature = headers.get('x-neon-signature');
	const kid = headers.get('x-neon-signature-kid');
	const timestamp = headers.get('x-neon-timestamp');
	if (!signature || !kid || !timestamp) throw new Error('Missing Neon Auth signature headers');

	const timestampMs = Number(timestamp);
	if (!Number.isFinite(timestampMs) || Math.abs(Date.now() - timestampMs) > 5 * 60 * 1_000) {
		throw new Error('Neon Auth webhook timestamp is outside the accepted window');
	}

	const [header, detachedPayload, signatureValue, extra] = signature.split('.');
	if (!header || detachedPayload !== '' || !signatureValue || extra !== undefined) {
		throw new Error('Invalid detached Neon Auth signature');
	}

	const payload = Buffer.from(rawBody, 'utf8').toString('base64url');
	const timestampedPayload = Buffer.from(`${timestamp}.${payload}`, 'utf8').toString('base64url');
	const signingInput = `${header}.${timestampedPayload}`;
	const publicKey = createPublicKey({ key: await getJwk(kid, jwksUrl, fetcher), format: 'jwk' });
	const valid = verify(
		null,
		Buffer.from(signingInput),
		publicKey,
		Buffer.from(signatureValue, 'base64url')
	);
	if (!valid) throw new Error('Invalid Neon Auth webhook signature');

	return JSON.parse(rawBody) as NeonAuthWebhookEnvelope;
}
