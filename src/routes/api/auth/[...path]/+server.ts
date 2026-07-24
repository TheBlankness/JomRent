import { NEON_AUTH_BASE_URL } from '$env/static/private';
import type { RequestHandler } from './$types';

const allowedHeaders = new Set([
	'accept',
	'accept-language',
	'content-type',
	'cookie',
	'origin',
	'referer',
	'user-agent'
]);

const proxy: RequestHandler = async ({ request, params, url, getClientAddress }) => {
	const path = params.path ?? '';
	if (!path || path.split('/').some((segment) => segment === '..')) {
		return new Response('Invalid auth path', { status: 400 });
	}

	const upstreamUrl = new URL(`${NEON_AUTH_BASE_URL.replace(/\/$/, '')}/${path}`);
	upstreamUrl.search = url.search;

	const headers = new Headers();
	for (const [name, value] of request.headers) {
		if (allowedHeaders.has(name.toLowerCase())) headers.set(name, value);
	}
	headers.set('x-forwarded-host', url.host);
	headers.set('x-forwarded-proto', url.protocol.replace(':', ''));
	try {
		headers.set('x-forwarded-for', getClientAddress());
	} catch {
		// Some adapters do not expose the client address in development.
	}

	const method = request.method.toUpperCase();
	const upstream = await fetch(upstreamUrl, {
		method,
		headers,
		body: method === 'GET' || method === 'HEAD' ? undefined : await request.arrayBuffer(),
		redirect: 'manual'
	});

	const responseHeaders = new Headers(upstream.headers);
	responseHeaders.delete('content-encoding');
	responseHeaders.delete('content-length');

	const getSetCookie = (upstream.headers as Headers & { getSetCookie?: () => string[] })
		.getSetCookie;
	if (getSetCookie) {
		responseHeaders.delete('set-cookie');
		for (const cookie of getSetCookie.call(upstream.headers)) {
			responseHeaders.append('set-cookie', cookie.replace(/;\s*Domain=[^;]+/gi, ''));
		}
	}

	const location = responseHeaders.get('location');
	if (location?.startsWith(NEON_AUTH_BASE_URL)) {
		responseHeaders.set(
			'location',
			`${url.origin}/api/auth${location.slice(NEON_AUTH_BASE_URL.length)}`
		);
	}

	return new Response(upstream.body, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: responseHeaders
	});
};

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
