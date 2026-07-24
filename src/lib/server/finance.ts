export type LateFeeInput = {
	totalDue: number;
	dueDate: Date;
	graceDays: number;
	type: string;
	value: number;
	asOf?: Date;
};

export function calculateLateFee(input: LateFeeInput): number {
	const asOf = input.asOf ?? new Date();
	const chargeableAt = new Date(input.dueDate);
	chargeableAt.setUTCDate(chargeableAt.getUTCDate() + input.graceDays);
	if (asOf <= chargeableAt || input.type === 'none') return 0;
	if (input.type === 'percentage') return roundMoney((input.totalDue * input.value) / 100);
	return roundMoney(input.value);
}

export function paymentStatus(totalDue: number, amountPaid: number) {
	if (amountPaid <= 0) return 'pending' as const;
	if (amountPaid + 0.001 >= totalDue) return 'paid' as const;
	return 'partial' as const;
}

export function roundMoney(value: number) {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function monthPeriod(value = new Date()) {
	return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-01`;
}
