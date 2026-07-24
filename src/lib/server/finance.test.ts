import { describe, expect, it } from 'vitest';
import { calculateLateFee, monthPeriod, paymentStatus, roundMoney } from './finance';

describe('calculateLateFee', () => {
	const dueDate = new Date('2026-07-01T00:00:00.000Z');
	it('does not charge during the grace period', () => {
		expect(
			calculateLateFee({
				totalDue: 1500,
				dueDate,
				graceDays: 3,
				type: 'fixed',
				value: 50,
				asOf: new Date('2026-07-04T00:00:00.000Z')
			})
		).toBe(0);
	});
	it('applies a fixed late fee after grace', () => {
		expect(
			calculateLateFee({
				totalDue: 1500,
				dueDate,
				graceDays: 3,
				type: 'fixed',
				value: 50,
				asOf: new Date('2026-07-05T00:00:00.000Z')
			})
		).toBe(50);
	});
	it('rounds percentage fees to currency precision', () => {
		expect(
			calculateLateFee({
				totalDue: 1234.56,
				dueDate,
				graceDays: 0,
				type: 'percentage',
				value: 2.5,
				asOf: new Date('2026-07-02T00:00:00.000Z')
			})
		).toBe(30.86);
	});
});

describe('paymentStatus', () => {
	it.each([
		[100, 0, 'pending'],
		[100, 40, 'partial'],
		[100, 100, 'paid']
	])('maps %s due and %s paid to %s', (due, paid, expected) => {
		expect(paymentStatus(due as number, paid as number)).toBe(expected);
	});
});

it('normalizes months and money', () => {
	expect(monthPeriod(new Date('2026-12-28T12:00:00.000Z'))).toBe('2026-12-01');
	expect(roundMoney(10.005)).toBe(10.01);
});
