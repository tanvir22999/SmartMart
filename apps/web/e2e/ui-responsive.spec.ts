import { expect, test } from '@playwright/test';

const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
];

test.describe('responsive shared navigation', () => {
  for (const viewport of viewports) {
    test(`fits and remains keyboard accessible at ${viewport.name} width`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/compare?ids=one');
      await expect(page.getByRole('search')).toBeVisible();

      const noHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noHorizontalOverflow).toBe(true);

      await page.keyboard.press('Tab');
      const skipLink = page.locator('a[href="#page-content"]');
      await expect(skipLink).toBeFocused();
      expect(await skipLink.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none');

      const menuButton = page.locator('button[aria-controls="primary-navigation"]');
      if (viewport.width < 768) {
        await expect(menuButton).toBeVisible();
        await menuButton.click();
      } else {
        await expect(menuButton).toBeHidden();
      }

      await expect(page.locator('#primary-navigation')).toBeVisible();
      await page.getByRole('button', { name: 'English' }).click();
      await expect(page.locator('#primary-navigation')).toContainText('Products');

      const englishHasNoOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(englishHasNoOverflow).toBe(true);
    });
  }
});
