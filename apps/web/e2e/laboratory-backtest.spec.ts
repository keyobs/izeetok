import { mockAnalysisApi } from './analysisApiFixture.ts';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => { await mockAnalysisApi(context); });

test('construire une stratégie -> lancer le backtest -> voir les résultats', async ({ page }) => {
  await page.goto('/laboratory');

  await page.getByTestId('rule-toggle-above-31').check();
  await page.getByTestId('window-toggle-1').click();
  await expect(page.getByTestId('window-toggle-1')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('play-rules').click();

  await expect(page.getByTestId('experiment-results')).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId('baseline-comparison').locator('tbody tr')).toHaveCount(5);
  await expect(page.getByTestId('monte-carlo')).toBeVisible();
  const firstGrid = page.getByTestId('generated-grid-row').first();
  await expect(firstGrid).toBeVisible();
  for (const axis of ['structure', 'originality', 'temporal', 'confidence']) {
    await expect(firstGrid.getByTestId(`generated-grid-${axis}`)).toHaveText(/^(100|[1-9]?\d) \/ 100$/);
  }
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('export-button').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^experiment-.*\.json$/);
  await expect(page.getByTestId('experiment-row')).toHaveCount(1);
  await expect(page.getByTestId('non-predictive-disclaimer')).toBeVisible();

  // Play stays off until something the test depends on changes.
  await expect(page.getByTestId('run-experiment-button')).toBeDisabled();
  await page.getByTestId('seed-roll-button').click();
  await expect(page.getByTestId('run-experiment-button')).toBeEnabled();
});
