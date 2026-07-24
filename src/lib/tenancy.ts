import { z } from 'zod';

export const tenancyInput = z
	.object({
		unitId: z.string().uuid(),
		startDate: z.string().date(),
		endDate: z.string().date().optional().or(z.literal('')),
		monthlyRent: z.coerce.number().positive(),
		securityDeposit: z.coerce.number().min(0),
		dueDay: z.coerce.number().int().min(1).max(28),
		graceDays: z.coerce.number().int().min(0).max(30),
		lateFeeType: z.enum(['none', 'fixed', 'percentage']),
		lateFeeValue: z.coerce.number().min(0)
	})
	.superRefine((value, context) => {
		if (value.endDate && value.endDate < value.startDate) {
			context.addIssue({
				code: 'custom',
				path: ['endDate'],
				message: 'The end date cannot be before the start date.'
			});
		}
	});

export type TenancyInput = z.infer<typeof tenancyInput>;
