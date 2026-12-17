import { test, expect } from '@playwright/test';

test.describe('SmartMart catalogue routes', () => {
  test('renders a dynamic product route with runtime params under Suspense', async ({ page }) => {
    await page.route('**/api/v1/products/product-1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'product-1',
            nameEn: 'Rice',
            nameBn: 'চাল',
            model: null,
            description: 'Test product',
            attributes: {},
            category: { id: 'category-1', nameEn: 'Grocery', nameBn: 'মুদি' },
            brand: null,
            variants: [],
          },
        }),
      });
    });

    await page.route('**/api/v1/products/product-1/offers**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { items: [] } }),
      });
    });

    await page.goto('/products/product-1');

    await expect(page.getByRole('heading', { level: 1, name: 'চাল' })).toBeVisible();
    await expect(page.getByText('এখন কোনো দোকান এটি বিক্রি করছে না।')).toBeVisible();
  });
});
