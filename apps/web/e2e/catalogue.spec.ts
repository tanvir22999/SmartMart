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
  test('uses browser geolocation instead of a hardcoded home city', async ({ page }) => {
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 24.8949, longitude: 91.8687 });
    await page.route('**/api/v1/categories**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
    });

    let searchParams: URLSearchParams | null = null;
    await page.route('**/api/v1/search/products**', async (route) => {
      searchParams = new URL(route.request().url()).searchParams;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { items: [] } }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Use my location' }).click();
    await expect(page.getByText('Your current location')).toBeVisible();
    await expect.poll(() => ({
      lat: searchParams?.get('lat'),
      lng: searchParams?.get('lng'),
      sort: searchParams?.get('sort'),
    })).toEqual({ lat: '24.8949', lng: '91.8687', sort: 'distance' });
  });
  test('shows only live nearby branches on the homepage after location is selected', async ({ page }) => {
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 23.8103, longitude: 90.4125 });
    await page.route('**/api/v1/categories**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
    });
    await page.route('**/api/v1/search/products**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { items: [] } }) });
    });
    await page.route('**/api/v1/shops/nearby**', async (route) => {
      const url = new URL(route.request().url());
      expect(url.searchParams.get('lat')).toBe('23.8103');
      expect(url.searchParams.get('lng')).toBe('90.4125');
      expect(url.searchParams.get('radiusKm')).toBe('5');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { items: [{
          branchId: 'branch-live-1',
          shopName: 'Verified Local Store',
          businessName: 'Verified Local Business',
          slug: 'verified-local-store',
          addressLine: 'Road 1',
          area: 'Dhanmondi',
          district: 'Dhaka',
          distanceKm: 1.4,
          isOpen: true,
          deliveryAvailable: true,
          latitude: 23.811,
          longitude: 90.413,
          phone: null,
        }], suggestedRadiusKm: null } }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Use my location' }).click();
    await expect(page.getByRole('heading', { name: 'Verified Local Store' })).toBeVisible();
    await expect(page.getByText('Sample shops')).toHaveCount(0);
    await expect(page.getByText('Fresh Basket')).toHaveCount(0);
  });


});