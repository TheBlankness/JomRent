import { describe, expect, it } from 'vitest';
import { safeRedirectTarget } from './redirect';

describe('safeRedirectTarget', () => {
	it('accepts internal application paths', () =>
		expect(safeRedirectTarget('/invite/token?x=1', '/app')).toBe('/invite/token?x=1'));
	it.each(['https://example.com', '//example.com', '\\example.com', null])(
		'rejects external or malformed target %s',
		(target) => expect(safeRedirectTarget(target, '/app')).toBe('/app')
	);
});
