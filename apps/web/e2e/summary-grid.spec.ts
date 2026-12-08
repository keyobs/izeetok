import { expect, test } from '@playwright/test';
import { mockAnalysisApi } from './analysisApiFixture.ts';

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test.describe(`sticky grid at ${viewport.width}px`, () => {
    test.use({ viewport, hasTouch: viewport.width < 720 });

    test('collapses below the menu, reopens on click or keyboard, and expands near the top', async ({ context, page }) => {
      await mockAnalysisApi(context);
      await context.addInitScript(() => {
        localStorage.setItem('izeetok:evaluated-grid', JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));
      });
      await page.goto('/geometry');
      await expect(page.getByTestId('gap-map')).toBeVisible();
      await expect(page.getByTestId('grid-score-structure')).toBeVisible();
      const toggle = page.getByTestId('grid-metrics-toggle');
      const panel = page.getByTestId('grid-metrics-panel');
      const sticky = page.getByTestId('global-grid-form-wrapper');
      const menuHeight = await page.locator('nav').first().evaluate((element) => element.getBoundingClientRect().height);
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      await page.evaluate((height) => window.scrollTo(0, height - 2), menuHeight);
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await page.evaluate((height) => window.scrollTo(0, height + 320), menuHeight);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(panel).toHaveAttribute('inert', '');
      await expect.poll(async () => (await panel.boundingBox())?.height).toBe(0);
      await expect.poll(async () => (await sticky.boundingBox())?.y).toBe(menuHeight);
      await expect(page.getByTestId('number-input-0').first()).toBeInViewport();

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByTestId('grid-score-structure')).toBeVisible();
      await expect(panel).not.toHaveAttribute('inert');
      await page.evaluate(() => window.scrollBy(0, 60));
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await page.evaluate(() => window.scrollBy(0, -30));
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await page.evaluate(() => window.scrollBy(0, 60));
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await page.evaluate((height) => window.scrollTo(0, height / 2), menuHeight);
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(page.getByTestId('grid-score-structure')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  });
}
