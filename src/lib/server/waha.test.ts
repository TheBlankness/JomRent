import { describe, expect, it, vi } from 'vitest';
import { renderWhatsAppMessage, WahaNotificationProvider, whatsappChatId } from './waha';

describe('WAHA notifications', () => {
	it('converts Malaysian international numbers to a WAHA chat id', () => {
		expect(whatsappChatId('+60 12-345 6789')).toBe('60123456789@c.us');
	});

	it('renders rent reminder details', () => {
		expect(
			renderWhatsAppMessage('rent-reminder', {
				amountDue: '1800',
				dueDate: '2026-08-01'
			})
		).toContain('1,800.00');
	});

	it('renders a WhatsApp authentication code', () => {
		expect(renderWhatsAppMessage('auth-otp', { code: '481516' })).toContain('481516');
		expect(renderWhatsAppMessage('auth-otp', { code: '481516' })).toContain('Do not share');
	});

	it('sends text through the configured WAHA session', async () => {
		const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
		const provider = new WahaNotificationProvider({
			apiUrl: 'https://whatsapp.example.com/',
			apiKey: 'secret',
			session: 'Renako',
			fetch
		});

		await expect(
			provider.send({
				recipient: '+60123456789',
				template: 'payment-confirmed',
				payload: { amount: '750' }
			})
		).resolves.toEqual({ accepted: true });
		expect(fetch).toHaveBeenCalledWith(
			'https://whatsapp.example.com/api/sendText',
			expect.objectContaining({
				method: 'POST',
				body: expect.stringContaining('"session":"Renako"')
			})
		);
	});
});
