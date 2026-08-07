import { describe, expect, it } from 'vitest';
import { authEmailToPhone, normalizePhone, phoneToAuthEmail } from './phone';

describe('phone auth identity', () => {
	it('normalizes Malaysian local numbers into a reserved internal identity', () => {
		expect(normalizePhone('012-386 6217')).toBe('+60123866217');
		expect(phoneToAuthEmail('012-386 6217')).toBe('60123866217@phone.jomrent.invalid');
	});

	it('restores a phone only from the reserved identity domain', () => {
		expect(authEmailToPhone('60123866217@phone.jomrent.invalid')).toBe('+60123866217');
		expect(authEmailToPhone('person@example.com')).toBe('');
	});

	it('rejects invalid phone identities', () => {
		expect(phoneToAuthEmail('abc')).toBe('');
		expect(authEmailToPhone('0123@phone.jomrent.invalid')).toBe('');
	});
});
