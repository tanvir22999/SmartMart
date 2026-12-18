import { expect, test, type Page } from '@playwright/test';

const branches = [
  {
    branchId: 'branch-1',
    shopId: 'shop-1',
    shopName: 'North Market',
    slug: 'north-market',
    businessName: 'North Market Ltd',
    phone: '+8801711111111',
    addressLine: 'House 1, Road 2',
    area: 'Uttara',
    district: 'Dhaka',
    latitude: 23.812,
    longitude: 90.414,
    distanceKm: 0.3,
    isOpen: true,
    deliveryAvailable: true,
    hasPublicListings: true,
  },
  {
    branchId: 'branch-2',
    shopId: 'shop-2',
    shopName: 'Second Market',
    slug: 'second-market',
    businessName: 'Second Market Ltd',
    phone: '+8801722222222',
    addressLine: 'House 3, Road 4',
    area: 'Uttara',
    district: 'Dhaka',
    latitude: 23.816,
    longitude: 90.419,
    distanceKm: 0.8,
    isOpen: true,
    deliveryAvailable: false,
    hasPublicListings: true,
  },
  {
    branchId: 'branch-3',
    shopId: 'shop-3',
    shopName: 'South Market',
    slug: 'south-market',
    businessName: 'South Market Ltd',
    phone: null,
    addressLine: 'House 5, Road 6',
    area: 'Uttara',
    district: 'Dhaka',
    latitude: 23.804,
    longitude: 90.407,
    distanceKm: 1.1,
    isOpen: false,
    deliveryAvailable: true,
    hasPublicListings: true,
  },
];

async function stubNearbyApi(page: Page) {
  await page.route('**/api/v1/shops/nearby**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { items: branches, count: branches.length, radiusKm: 5, suggestedRadiusKm: null } }),
    }),
  );
}

test.describe('nearby shop multi-pin map (FR-CUS-016)', () => {
  test('renders a marker for every nearby branch and opens the selected shop', async ({ page }) => {
    await stubNearbyApi(page);
    await page.route('https://*.tile.openstreetmap.org/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/F3cAAAAASUVORK5CYII=', 'base64'),
      }),
    );

    await page.goto('/shops/nearby');
    await page.getByLabel('অক্ষাংশ').fill('23.8103');
    await page.getByLabel('দ্রাঘিমাংশ').fill('90.4125');
    await page.getByRole('button', { name: 'খুঁজুন' }).click();
    await expect(page.getByText('3টি কাছের শাখা পাওয়া গেছে')).toBeVisible();

    await page.getByRole('button', { name: 'মানচিত্র' }).click();
    await expect(page.getByRole('region', { name: 'কাছের সব দোকানের ইন্টারঅ্যাকটিভ মানচিত্র' })).toBeVisible();
    await expect(page.locator('.smartmart-map-div-icon')).toHaveCount(3);

    await page.locator('.smartmart-map-div-icon[title^="2."]').click();
    await expect(page.getByRole('heading', { name: 'Second Market' })).toBeVisible();
    await expect(page.getByRole('complementary').getByRole('link', { name: 'দোকানের বিস্তারিত' })).toHaveAttribute('href', '/shops/second-market');
  });

  test('returns to the list when the configured map tile provider fails', async ({ page }) => {
    await stubNearbyApi(page);
    await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort());

    await page.goto('/shops/nearby');
    await page.getByLabel('অক্ষাংশ').fill('23.8103');
    await page.getByLabel('দ্রাঘিমাংশ').fill('90.4125');
    await page.getByRole('button', { name: 'খুঁজুন' }).click();
    await expect(page.getByText('3টি কাছের শাখা পাওয়া গেছে')).toBeVisible();

    await page.getByRole('button', { name: 'মানচিত্র' }).click();
    await expect(page.getByText('মানচিত্র লোড করা যায়নি। কাছের দোকানের তালিকা নিচে পাওয়া যাবে।')).toBeVisible();
    await expect(page.getByRole('button', { name: 'তালিকা' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'North Market' })).toBeVisible();
  });
});
