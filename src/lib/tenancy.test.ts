import { describe, expect, it } from 'vitest';
import { tenancyInput } from './tenancy';

const validTerms = {
	unitId: '11111111-1111-4111-8111-111111111111',
	startDate: '2026-08-01',
	endDate: '',
	monthlyRent: '1800',
	securityDeposit: '3600',
	dueDay: '1',
	graceDays: '3',
	lateFeeType: 'fixed',
	lateFeeValue: '50'
};

describe('tenancyInput', () => {
	it('coerces valid form values', () => {
		const result = tenancyInput.parse(validTerms);
		expect(result.monthlyRent).toBe(1800);
		expect(result.dueDay).toBe(1);
	});

	it('rejects an end date before the start date', () => {
		const result = tenancyInput.safeParse({ ...validTerms, endDate: '2026-07-31' });
		expect(result.success).toBe(false);
		expect(result.error?.issues[0].message).toBe('The end date cannot be before the start date.');
	});
});
