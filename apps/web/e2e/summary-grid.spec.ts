import { expect, test } from '@playwright/test';
import { mockAnalysisApi } from './analysisApiFixture.ts';

for (const viewport of [{ width: 1100, height: 600 }, { width: 390, height: 844 }]) {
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

for (const width of [1200, 1440, 1920]) {
  test(`metrics sit beside the grid, history and family above the four scores, at ${width}px and stay visible on scroll`, async ({ context, page }) => {
    await mockAnalysisApi(context);
    await context.addInitScript(() => {
      localStorage.setItem('izeetok:evaluated-grid', JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));
    });
    await page.setViewportSize({ width, height: 600 });
    await page.goto('/geometry');
    await expect(page.getByTestId('grid-score-confidence')).toBeVisible();
    await expect(page.getByTestId('grid-metrics-toggle')).toHaveCount(0);

    const layout = await page.getByTestId('summary-grid').evaluate((element) => {
      const box = (testId: string) => element.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect();
      const stats = Array.from(element.querySelectorAll('[data-testid="grid-history-stat"], [data-testid="grid-family-stat"], [data-testid^="grid-score-"]'), (stat) => stat.getBoundingClientRect());
      return {
        actionsAfterStars: box('grid-form-actions').x > box('star-input-1').right,
        metricsAfterActions: box('grid-metrics').x > box('grid-form-actions').right,
        rows: stats.map((stat) => Math.round(stat.y) === Math.round(stats[0].y) ? 1 : 2),
        scoresFromLeft: Math.round(stats[2].x) === Math.round(stats[0].x),
        helpAfterFirstRow: box('grid-metrics-help').x >= Math.max(...stats.map((stat) => stat.right)) && box('grid-metrics-help').y < stats[2].y,
        noTallerThanForm: box('grid-metrics').height <= box('grid-input-form').height,
      };
    });
    expect(layout).toEqual({ actionsAfterStars: true, metricsAfterActions: true, rows: [1, 1, 2, 2, 2, 2], scoresFromLeft: true, helpAfterFirstRow: true, noTallerThanForm: true });

    const submit = page.getByTestId('global-grid-submit');
    await expect(submit).toHaveAttribute('data-modified', 'false');
    await page.getByTestId('number-input-0').fill('4');
    await page.getByTestId('number-input-1').focus();
    await expect(submit).toHaveAttribute('data-modified', 'true');
    // Polled: the fields fade to their new colour.
    const colors = () => page.evaluate(() => {
      const color = (testId: string, target = (element: Element) => element) => getComputedStyle(target(document.querySelector(`[data-testid="${testId}"]`)!)).color;
      const [changed, kept, icon] = [color('number-input-0'), color('number-input-2'), color('global-grid-submit', (element) => element.querySelector('svg')!)];
      return { sameAsIcon: changed === icon, keptDiffers: kept !== changed };
    });
    await expect.poll(colors).toEqual({ sameAsIcon: true, keptDiffers: true });
    await page.getByTestId('number-input-0').fill('3');
    await expect(submit).toHaveAttribute('data-modified', 'false');

    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(page.getByTestId('grid-score-structure')).toBeInViewport();
    await expect(page.getByTestId('grid-metrics-panel')).not.toHaveAttribute('inert');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
