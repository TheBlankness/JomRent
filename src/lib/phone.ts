export function normalizePhone(value: string) {
	let digits = value.replace(/\D/g, '');
	if (digits.startsWith('0')) digits = `60${digits.slice(1)}`;
	return digits ? `+${digits}` : '';
}

export function isValidPhone(value: string) {
	return /^\+[1-9]\d{7,14}$/.test(normalizePhone(value));
}

const PHONE_IDENTITY_DOMAIN = 'phone.jomrent.invalid';

export function phoneToAuthEmail(value: string) {
	const phone = normalizePhone(value);
	if (!/^\+[1-9]\d{7,14}$/.test(phone)) return '';
	return `${phone.slice(1)}@${PHONE_IDENTITY_DOMAIN}`;
}

export function authEmailToPhone(value: string) {
	const match = value
		.trim()
		.toLowerCase()
		.match(new RegExp(`^([1-9]\\d{7,14})@${PHONE_IDENTITY_DOMAIN.replaceAll('.', '\\.')}$`));
	return match ? `+${match[1]}` : '';
}
