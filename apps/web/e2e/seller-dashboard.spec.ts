import { test, expect } from '@playwright/test';

test.describe('Seller workspace dashboard', () => {
  test('renders real dashboard metrics in Bangla and English', async ({ page }) => {
    await page.route('**/api/v1/seller/business/dashboard', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        profile: { businessName: 'Dhaka Traders', status: 'APPROVED', rejectionReason: null },
        shops: 1, branches: 2,
        listings: { total: 8, active: 6, draft: 2, inactive: 0, archived: 0 },
        inventory: { records: 8, onHand: 50, reserved: 5, available: 45, lowStock: 1, outOfStock: 0 },
        offlineSales30Days: { completedCount: 3, voidedCount: 1, completedAmount: 1200, voidedAmount: 100, recent: [] },
        onlineOrders: { available: false, reason: 'ORDER_API_NOT_MERGED' },
        period: { from: '2026-11-18T00:00:00.000Z', to: '2026-12-18T00:00:00.000Z' },
      }),
    }));
    await page.goto('/seller');
    await expect(page.getByRole('heading', { level: 1, name: 'ব্যবসার সারসংক্ষেপ' })).toBeVisible();
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Business overview' })).toBeVisible();
    await expect(page.getByText('Dhaka Traders')).toBeVisible();
    await expect(page.getByText('Online order metrics will appear when the checkout/order API is merged and available.')).toBeVisible();
  });

  test('remains usable without horizontal overflow on a 360px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.route('**/api/v1/seller/business/dashboard', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        profile: { businessName: 'Shop', status: 'APPROVED', rejectionReason: null },
        shops: 1, branches: 1,
        listings: { total: 0, active: 0, draft: 0, inactive: 0, archived: 0 },
        inventory: { records: 0, onHand: 0, reserved: 0, available: 0, lowStock: 0, outOfStock: 0 },
        offlineSales30Days: { completedCount: 0, voidedCount: 0, completedAmount: 0, voidedAmount: 0, recent: [] },
        onlineOrders: { available: false, reason: 'ORDER_API_NOT_MERGED' },
        period: { from: '2026-11-18T00:00:00.000Z', to: '2026-12-18T00:00:00.000Z' },
      }),
    }));
    await page.goto('/seller');
    await expect(page.getByRole('heading', { level: 1, name: 'ব্যবসার সারসংক্ষেপ' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
