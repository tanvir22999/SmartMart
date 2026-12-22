import { test, expect, type Page } from '@playwright/test';

// FR-ADM-010 / FR-ADM-011 admin pages, with the API mocked at the network edge.
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const cat = (id: string, parentId: string | null, over: Record<string, unknown> = {}) => ({
  id, parentId, nameEn: `Category ${id}`, nameBn: `ক্যাটাগরি ${id}`, slug: `category-${id}`, isActive: true, isRestricted: false,
  isPerishable: false, sortOrder: 0, productCount: 0, childCount: 0, sellerCount: 0, attributeCount: 0, deletable: true, ...over,
});
const brand = (id: string, over: Record<string, unknown> = {}) => ({ id, name: `Brand ${id}`, nameBn: null, isActive: true, productCount: 0, ...over });
const attr = (id: string, over: Record<string, unknown> = {}) => ({
  id, categoryId: 'a', key: `key_${id}`, labelEn: `Label ${id}`, labelBn: `লেবেল ${id}`, dataType: 'TEXT', unit: null, isRequired: false, isVariant: false, ...over,
});

const LONG = 'A very long name that must wrap instead of overflowing the narrow screen';
const VIEWPORTS = [320, 360, 390, 430, 768, 1024, 1280, 1440];

async function mockApi(page: Page) {
  await page.route(/\/api\/v1\/admin\/categories$/, (route) =>
    route.fulfill(json([cat('a', null, { nameEn: LONG, productCount: 3, attributeCount: 2, childCount: 1, deletable: false }), cat('b', 'a', { isActive: false, isRestricted: true }), cat('d', null)])));
  await page.route(/\/api\/v1\/admin\/brands(\?.*)?$/, (route) =>
    route.fulfill(json([brand('x', { name: LONG, nameBn: 'ব্র্যান্ড', productCount: 5 }), brand('y', { isActive: false })])));
  await page.route(/\/api\/v1\/admin\/categories\/[^/]+\/attributes$/, (route) =>
    route.fulfill(json([attr('w', { labelEn: LONG, dataType: 'NUMBER', unit: 'kg', isRequired: true, isVariant: true })])));
}

test.describe('Admin catalogue management', () => {
  test('categories: reorders, moves a category and moves products', async ({ page }) => {
    const list = [cat('a', null, { productCount: 2, deletable: false }), cat('t', null), cat('d', null)];
    const calls: Array<{ method: string; url: string; body: unknown }> = [];
    await page.route(/\/api\/v1\/admin\/categories(\/.*)?$/, async (route) => {
      const req = route.request();
      if (req.method() === 'GET') return route.fulfill(json(list));
      calls.push({ method: req.method(), url: req.url(), body: req.postDataJSON() });
      return route.fulfill(json({ id: 'x', moved: 2, orderedIds: [] }));
    });

    await page.goto('/admin/categories');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Categories' })).toBeVisible();

    await page.getByRole('button', { name: 'Move Category d up' }).click();
    await expect(page.getByText('Order saved.')).toBeVisible();
    expect(calls[0]).toMatchObject({ method: 'POST', body: { parentId: null, orderedIds: ['a', 'd', 't'] } });

    await page.getByRole('button', { name: 'Edit' }).nth(1).click();
    await page.getByLabel('Parent category').selectOption('a');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Category saved.')).toBeVisible();
    expect(calls[1]).toMatchObject({ method: 'PATCH', body: { parentId: 'a' } });

    await page.getByRole('button', { name: 'Move products', exact: true }).first().click();
    await page.getByLabel('Move all products to').selectOption('t');
    await page.getByRole('button', { name: 'Move products', exact: true }).first().click();
    await expect(page.getByText('Products moved.')).toBeVisible();
    expect(calls[2]).toMatchObject({ method: 'POST', body: { targetCategoryId: 't' } });
    expect(calls[2].url).toMatch(/\/admin\/categories\/a\/move-products$/);
  });

  test('brands: merges a duplicate into the kept brand', async ({ page }) => {
    let merged: unknown;
    await page.route(/\/api\/v1\/admin\/brands\/[^/]+\/merge$/, (route) => {
      merged = { url: route.request().url(), body: route.request().postDataJSON() };
      return route.fulfill(json({ movedProducts: 2 }));
    });
    await page.route(/\/api\/v1\/admin\/brands(\?.*)?$/, (route) => route.fulfill(json([brand('a', { productCount: 2 }), brand('b')])));
    await page.goto('/admin/brands');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('button', { name: 'Merge into…' }).first().click();
    await page.getByLabel('Keep this brand').selectOption('b');
    await page.getByRole('button', { name: 'Confirm merge' }).click();
    await expect(page.getByText('Brands merged.')).toBeVisible();
    expect(merged).toMatchObject({ body: { targetId: 'b' } });
  });

  test('attributes: preselects the category from the link and adds an attribute with type and unit', async ({ page }) => {
    let created: unknown;
    await page.route(/\/api\/v1\/admin\/categories$/, (route) => route.fulfill(json([cat('a', null)])));
    await page.route(/\/api\/v1\/admin\/categories\/a\/attributes$/, (route) => {
      if (route.request().method() === 'POST') { created = route.request().postDataJSON(); return route.fulfill(json(attr('n'), 201)); }
      return route.fulfill(json([]));
    });
    await page.goto('/admin/attributes?category=a');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByLabel('Category')).toHaveValue('a');
    await page.getByRole('button', { name: 'Add attribute' }).click();
    await page.getByLabel('Key').fill('weight');
    await page.getByLabel('Label (English)').fill('Weight');
    await page.getByLabel('Label (Bangla)').fill('ওজন');
    await page.getByLabel('Type').selectOption('NUMBER');
    await page.getByLabel('Unit (optional)').fill('kg');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Attribute added.')).toBeVisible();
    expect(created).toMatchObject({ key: 'weight', dataType: 'NUMBER', unit: 'kg' });
  });

  for (const width of VIEWPORTS) {
    for (const path of ['/admin/categories', '/admin/brands', '/admin/attributes?category=a']) {
      test(`${path} has no horizontal overflow and 44px targets at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page);
        await page.goto(path);
        await page.getByRole('button', { name: 'English' }).click();
        if (path.endsWith('categories')) await page.getByRole('button', { name: 'Edit' }).first().click();
        else if (path.includes('brands')) await page.getByRole('button', { name: 'Edit' }).first().click();
        else {
          await page.route(/\/api\/v1\/admin\/categories$/, (route) => route.fulfill(json([cat('a', null)])));
          await page.getByRole('button', { name: 'Add attribute' }).click();
        }
        await expect(page.locator('main form').first()).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        const small = await page.locator('main button:visible, main input:visible, main select:visible').evaluateAll((els) =>
          els.filter((el) => (el as HTMLElement).getBoundingClientRect().height < 43.5 && (el as HTMLInputElement).type !== 'checkbox')
            .map((el) => el.outerHTML.slice(0, 80)));
        expect(small).toEqual([]);
      });
    }
  }

  test('keyboard: the category editor is reachable by Tab with a visible focus ring', async ({ page }) => {
    await mockApi(page);
    await page.goto('/admin/categories');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByLabel('Name (English)').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Name (Bangla)')).toBeFocused();
    const ring = await page.getByLabel('Name (Bangla)').evaluate((el) => `${getComputedStyle(el).outlineStyle}|${getComputedStyle(el).boxShadow}`);
    expect(ring).not.toBe('none|none');
  });
});
