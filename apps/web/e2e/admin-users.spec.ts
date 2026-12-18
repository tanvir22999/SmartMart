import { test, expect } from '@playwright/test';

test.describe('Admin user management', () => {
  test('searches users and confirms suspension with an audit reason', async ({ page }) => {
    const user = { id: '11111111-1111-4111-8111-111111111111', name: 'Demo Customer', email: 'demo@example.com', phone: '+8801700000000', status: 'ACTIVE', language: 'en', createdAt: '2026-12-01T00:00:00Z', roles: [{ role: 'CUSTOMER' }], sellerProfile: null };
    let status = 'ACTIVE';
    const queries: string[] = [];
    let action: unknown;
    await page.route(/\/api\/v1\/admin\/users\?/, async route => {
      queries.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [{ ...user, status }], total: 1, page: 1, pageSize: 20, pageCount: 1 }) });
    });
    await page.route('**/api/v1/admin/users/*/status', async route => {
      action = route.request().postDataJSON();
      status = (action as { status: string }).status;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ userId: user.id, status, replayed: false }) });
    });
    await page.goto('/admin/users');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'User management' })).toBeVisible();
    await page.getByLabel('Search name, email or phone').fill('Demo');
    await expect(page.getByText('Demo Customer')).toBeVisible();
    await page.getByRole('button', { name: 'Suspend' }).click();
    await page.getByLabel('Reason (required)').fill('Fraud investigation');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByRole('cell', { name: 'SUSPENDED', exact: true })).toBeVisible();
    expect(action).toEqual({ status: 'SUSPENDED', reason: 'Fraud investigation' });
    expect(queries.some(url => url.includes('q=Demo'))).toBe(true);
  });

  test('keeps user table horizontally contained on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.route(/\/api\/v1\/admin\/users\?/, route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], total: 0, page: 1, pageSize: 20, pageCount: 0 }) }));
    await page.goto('/admin/users');
    await expect(page.getByText('কোনো ব্যবহারকারী পাওয়া যায়নি।')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
