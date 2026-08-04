import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getUserReferralStats } from '$lib/server/referrals';

export const GET: RequestHandler = async ({ locals }) => {
	// Ensure user is authenticated
	if (!locals.user?.id) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const stats = await getUserReferralStats(locals.user.id);
		
		if (!stats || (stats.totalReferred === 0 && stats.activeReferred === 0)) {
			return json({ 
				totalReferred: 0, 
				activeReferred: 0, 
				message: 'You haven&#39<t; referred anyone yet. Share your code to invite other landlords!' 
			});
		}

		return json(stats);
	} catch (error: any) {
		console.error('Referral stats fetch error:', error);
		return json({ 
			error: 'Failed to load referral statistics',
			totalReferred: 0,
			activeReferred: 0
		}, { status: 500 });
	}
};
