import { test, expect } from '@playwright/test';

test.describe('Password recovery (FR-CUS-003)', () => {
  test('reaches recovery from sign-in and resets the password in Bangla and English', async ({ page }) => {
    const calls: { url: string; body: unknown }[] = [];
    await page.route('**/api/v1/auth/password/**', async (route) => {
      calls.push({ url: route.request().url(), body: route.request().postDataJSON() });
      const forgot = route.request().url().endsWith('/forgot');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(forgot ? { message: 'sent', expiresInSeconds: 900 } : { message: 'done' }),
      });
    });

    await page.goto('/onboarding');
    await page.getByRole('link', { name: 'পাসওয়ার্ড ভুলে গেছেন?' }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('পাসওয়ার্ড ভুলে গেছেন?');

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Forgot your password?' })).toBeVisible();
    await page.locator('input[type="email"]').fill('shopper@example.com');
    await page.getByRole('button', { name: 'Send reset code' }).click();

    await expect(page.getByText(/valid for 15 minutes and works once/)).toBeVisible();
    await page.getByLabel('Reset code').fill('123456');
    await page.getByLabel(/^New password/).fill('Brand-New-Pass-456');
    await page.getByLabel('Repeat new password').fill('Brand-New-Pass-456');
    await page.getByRole('button', { name: 'Reset password' }).click();

    await expect(page.getByText(/all devices were signed out/)).toBeVisible();
    expect(calls.map((c) => c.url.split('/').pop())).toEqual(['forgot', 'reset']);
    expect(calls[1].body).toEqual({ identifier: 'shopper@example.com', code: '123456', newPassword: 'Brand-New-Pass-456' });
  });

  test('shows the server error for an expired or used code', async ({ page }) => {
    await page.route('**/api/v1/auth/password/forgot', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'sent', expiresInSeconds: 900 }) }));
    await page.route('**/api/v1/auth/password/reset', (route) =>
      route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: 'The reset code is invalid or has expired.' }) }));

    await page.goto('/forgot-password');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByLabel('Email address').fill('shopper@example.com');
    await page.getByRole('button', { name: 'Send reset code' }).click();
    await page.getByLabel('Reset code').fill('654321');
    await page.getByLabel(/^New password/).fill('Brand-New-Pass-456');
    await page.getByLabel('Repeat new password').fill('Brand-New-Pass-456');
    await page.getByRole('button', { name: 'Reset password' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'The reset code is invalid' })).toHaveText('The reset code is invalid or has expired.');
  });

  test('account security lists devices and changes the password', async ({ page }) => {
    await page.route('**/api/v1/auth/sessions', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [
          { id: 's1', userAgent: 'Firefox on Linux', ipAddress: null, createdAt: '2026-12-01T10:00:00Z', lastUsedAt: null, current: true },
          { id: 's2', userAgent: 'Chrome on Android', ipAddress: null, createdAt: '2026-12-02T10:00:00Z', lastUsedAt: null, current: false },
        ] }),
      }));
    await page.route('**/api/v1/auth/password/change', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'ok', otherSessionsRevoked: 1 }) }));

    await page.goto('/account/security');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('Chrome on Android')).toBeVisible();
    await expect(page.getByText(/This device/)).toBeVisible();

    await page.getByLabel('Current password').fill('Old-Password-123');
    await page.getByLabel(/^New password/).fill('Brand-New-Pass-456');
    await page.getByLabel('Repeat new password').fill('Brand-New-Pass-456');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed. 1 other device(s) were signed out.')).toBeVisible();
  });
});
