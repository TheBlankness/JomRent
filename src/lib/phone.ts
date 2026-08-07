export function normalizePhone(value: string) {
	let digits = value.replace(/\D/g, '');
	if (digits.startsWith('0')) digits = `60${digits.slice(1)}`;
	return digits ? `+${digits}` : '';
}

export function isValidPhone(value: string) {
	return /^\+[1-9]\d{7,14}$/.test(normalizePhone(value));
}
