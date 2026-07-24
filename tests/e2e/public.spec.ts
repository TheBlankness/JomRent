import { expect, test } from '@playwright/test';

test('public landing page exposes the primary journeys', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle(/JomRent/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('rentals');
	await expect(page.getByRole('link', { name: /get started/i }).first()).toBeVisible();
});

test('account recovery is reachable from sign in', async ({ page }) => {
	await page.goto('/auth/sign-in');
	await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
	await page.getByRole('link', { name: /forgot password/i }).click();
	await expect(page).toHaveURL(/\/auth\/forgot-password$/);
});

test('workspace routes require a secure session', async ({ page }) => {
	await page.goto('/app');
	await expect(page).toHaveURL(/\/auth\/sign-in\?next=/);
});
