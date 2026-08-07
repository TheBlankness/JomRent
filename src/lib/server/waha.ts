export type WahaNotification = {
	recipient: string;
	template: string;
	payload: Record<string, unknown>;
};

type Fetch = typeof fetch;

type WahaOptions = {
	apiUrl: string;
	apiKey: string;
	session: string;
	fetch?: Fetch;
};

const money = new Intl.NumberFormat('en-MY', {
	style: 'currency',
	currency: 'MYR',
	minimumFractionDigits: 2
});

function value(payload: Record<string, unknown>, key: string, fallback = '') {
	const item = payload[key];
	return typeof item === 'string' || typeof item === 'number' ? String(item) : fallback;
}

export function whatsappChatId(recipient: string) {
	const digits = recipient.trim().replace(/[\s()+-]/g, '');
	if (!/^[1-9]\d{7,14}$/.test(digits)) throw new Error('Invalid WhatsApp recipient number');
	return `${digits}@c.us`;
}

export function renderWhatsAppMessage(template: string, payload: Record<string, unknown>) {
	const amount = Number(value(payload, 'amountDue', value(payload, 'amount', '0')));
	const formattedAmount = Number.isFinite(amount) ? money.format(amount) : money.format(0);
	switch (template) {
		case 'rent-reminder':
			return `JomRent reminder: ${formattedAmount} is due on ${value(payload, 'dueDate', 'the upcoming due date')}. Please update your payment in JomRent once paid.`;
		case 'late-payment-warning':
			return `JomRent payment notice: ${formattedAmount} remains outstanding after the due date. Please contact your landlord or update your payment status in JomRent.`;
		case 'payment-confirmed':
			return `JomRent update: your payment of ${formattedAmount} has been confirmed.`;
		case 'auth-otp':
			return `Your JomRent verification code is ${value(payload, 'code')}. It expires in 5 minutes. Do not share this code with anyone.`;
		case 'maintenance-reported':
			return `JomRent maintenance alert: ${value(payload, 'title', 'A new issue')} was reported with ${value(payload, 'priority', 'normal')} priority.`;
		case 'maintenance-updated':
			return `JomRent maintenance update: the report is now ${value(payload, 'status', 'updated')}.${value(payload, 'note') ? ` ${value(payload, 'note')}` : ''}`;
		default:
			return `JomRent notification: ${template.replaceAll('-', ' ')}.`;
	}
}

export class WahaNotificationProvider {
	private readonly fetch: Fetch;

	constructor(private readonly options: WahaOptions) {
		this.fetch = options.fetch ?? globalThis.fetch;
	}

	async send(message: WahaNotification) {
		try {
			const response = await this.fetch(`${this.options.apiUrl.replace(/\/$/, '')}/api/sendText`, {
				method: 'POST',
				headers: {
					Accept: 'application/json',
					'Content-Type': 'application/json',
					'X-Api-Key': this.options.apiKey
				},
				body: JSON.stringify({
					session: this.options.session,
					chatId: whatsappChatId(message.recipient),
					text: renderWhatsAppMessage(message.template, message.payload)
				}),
				signal: AbortSignal.timeout(10_000)
			});
			if (!response.ok) {
				const body = (await response.text()).slice(0, 300);
				return { accepted: false, error: `WAHA HTTP ${response.status}: ${body}` };
			}
			return { accepted: true };
		} catch (cause) {
			return {
				accepted: false,
				error: cause instanceof Error ? cause.message : 'WAHA request failed'
			};
		}
	}
}
