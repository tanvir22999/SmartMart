import { test, expect } from '@playwright/test';

const row = (id: string, parentId: string | null, over: Record<string, unknown> = {}) => ({
  id, parentId, nameEn: `Category ${id}`, nameBn: `ক্যাটাগরি ${id}`, slug: `category-${id}`, isActive: true,
  isRestricted: false, isPerishable: false, sortOrder: 0, productCount: 0, childCount: 0, sellerCount: 0, deletable: true, ...over,
});

const VIEWPORTS = [320, 360, 390, 768, 1024, 1280, 1440];

test.describe('Admin category management (FR-ADM-010)', () => {
  test('adds a subcategory and deactivates a category', async ({ page }) => {
    let list = [row('a', null, { childCount: 1, deletable: false }), row('b', 'a', { childCount: 1, deletable: false }), row('c', 'b')];
    const calls: { method: string; url: string; body: unknown }[] = [];
    await page.route(/\/api\/v1\/admin\/categories(\/[^/]+)?$/, async (route) => {
      const req = route.request();
      if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
      calls.push({ method: req.method(), url: req.url(), body: req.postDataJSON() });
      if (req.method() === 'PATCH') list = list.map((c) => (req.url().endsWith(`/${c.id}`) ? { ...c, ...req.postDataJSON() } : c));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'x' }) });
    });

    await page.goto('/admin/categories');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Categories' })).toBeVisible();
    // Third level: no "Add subcategory" there, so only a and b offer it.
    await expect(page.getByRole('button', { name: 'Add subcategory' })).toHaveCount(2);

    await page.getByRole('button', { name: 'Add subcategory' }).first().click();
    await page.getByLabel('Name (English)').fill('Phones');
    await page.getByLabel('Name (Bangla)').fill('ফোন');
    await expect(page.getByLabel('Slug')).toHaveValue('phones');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('“Phones” added.')).toBeVisible();
    expect(calls[0]).toMatchObject({ method: 'POST', body: { slug: 'phones', parentId: 'a' } });

    await page.getByRole('button', { name: 'Deactivate' }).last().click();
    await expect(page.getByText('Category deactivated.')).toBeVisible();
    await expect(page.getByText('Inactive')).toBeVisible();
  });

  for (const width of VIEWPORTS) {
    test(`has no horizontal overflow at ${width}px with the editor open`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const long = 'A very long category name that must wrap instead of overflowing the screen';
      await page.route(/\/api\/v1\/admin\/categories$/, (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
          row('a', null, { nameEn: long, slug: 'a-very-long-slug-value-that-is-also-quite-long-indeed', childCount: 1, deletable: false }),
          row('b', 'a', { childCount: 1, deletable: false }), row('c', 'b', { isActive: false, isRestricted: true, isPerishable: true }),
        ]) }));
      await page.goto('/admin/categories');
      await page.getByRole('button', { name: 'English' }).click();
      await page.getByRole('button', { name: 'Edit' }).first().click();
      await expect(page.getByLabel('Name (English)')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      // Every interactive control in the editor is at least 44px tall.
      const small = await page.locator('main button:visible, main input:visible, main select:visible').evaluateAll((els) =>
        els.filter((el) => (el as HTMLElement).getBoundingClientRect().height < 43.5 && (el as HTMLInputElement).type !== 'checkbox')
          .map((el) => el.outerHTML.slice(0, 80)));
      expect(small).toEqual([]);
    });
  }

  test('keyboard: the editor fields are reachable by Tab and focus is visible', async ({ page }) => {
    await page.route(/\/api\/v1\/admin\/categories$/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([row('a', null)]) }));
    await page.goto('/admin/categories');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Name (English)').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Name (Bangla)')).toBeFocused();
    const outline = await page.getByLabel('Name (Bangla)').evaluate((el) => {
      const s = getComputedStyle(el);
      return `${s.outlineStyle}|${s.boxShadow}`;
    });
    expect(outline).not.toBe('none|none');
  });
});
