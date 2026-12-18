import { test, expect } from '@playwright/test';

test.describe('Admin product review (SRS §3.4 proposals go to admin review)', () => {
  test('approves a proposed product and rejects another with a reason', async ({ page }) => {
    const product = (id: string, name: string) => ({
      id, nameEn: name, nameBn: null, model: 'M1', status: 'PENDING', attributes: { ram: '8GB' },
      createdAt: '2026-12-10T08:00:00Z', category: { id: 'c', nameEn: 'Phones' }, brand: { id: 'b', name: 'Acme' }, variants: [],
    });
    let queue = [product('p1', 'Acme Phone One'), product('p2', 'Acme Phone Two')];
    const decisions: unknown[] = [];

    await page.route(/\/api\/v1\/admin\/products\?status=/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(queue) }));
    await page.route('**/api/v1/admin/products/*/decision', async (route) => {
      const id = route.request().url().split('/').slice(-2)[0];
      decisions.push({ id, ...route.request().postDataJSON() });
      queue = queue.filter((p) => p.id !== id);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id, status: 'ACTIVE' }) });
    });

    await page.goto('/admin/catalogue');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Product review' })).toBeVisible();
    await expect(page.getByText('Acme Phone One')).toBeVisible();

    await page.getByRole('button', { name: 'Approve', exact: true }).first().click();
    await expect(page.getByText(/approved\. It can now appear in customer search/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acme Phone One' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Reject…' }).click();
    await page.getByLabel('Reason for rejection').fill('Counterfeit listing');
    await page.getByRole('button', { name: 'Confirm rejection' }).click();
    await expect(page.getByText('No products are waiting for review.')).toBeVisible();
    expect(decisions).toEqual([
      { id: 'p1', decision: 'APPROVE' },
      { id: 'p2', decision: 'REJECT', reason: 'Counterfeit listing' },
    ]);
  });

  test('has no horizontal overflow at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.route(/\/api\/v1\/admin\/products\?status=/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/admin/catalogue');
    await expect(page.getByText(/waiting for review|অপেক্ষমাণ নেই/)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
