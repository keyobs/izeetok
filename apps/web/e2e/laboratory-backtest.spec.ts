import { mockAnalysisApi } from './analysisApiFixture.ts';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => { await mockAnalysisApi(context); });

test('construire une stratégie -> lancer le backtest -> voir les résultats', async ({ page }) => {
  await page.goto('/laboratory');

  await page.getByTestId('rule-toggle-above-31').check();
  await page.getByTestId('window-toggle-1').click();
  await expect(page.getByTestId('window-toggle-1')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('play-rules').click();

  const panel = page.getByTestId('current-test-panel');
  await expect(panel).toBeVisible({ timeout: 15000 });
  await panel.getByTestId('tab-draws').click();
  const firstDraw = panel.getByTestId('draw-row').first();
  await expect(firstDraw).toBeVisible();
  for (const axis of ['structure', 'originality', 'temporal', 'confidence']) {
    await expect(firstDraw.getByTestId(`draw-score-${axis}`)).toHaveText(/^(100|[1-9]?\d)$/);
  }

  await panel.getByTestId('tab-test').click();
  await expect(panel.getByTestId('recap-rules')).toContainText('numéros au-dessus de 31');

  // Play stays off until something the test depends on changes.
  await expect(page.getByTestId('run-experiment-button')).toBeDisabled();
  await page.getByTestId('seed-roll-button').click();
  await expect(page.getByTestId('run-experiment-button')).toBeEnabled();
});

test('le test en cours survit au rechargement et se réinitialise', async ({ page }) => {
  await page.goto('/laboratory');
  await expect(page.getByTestId('current-test-panel')).toHaveCount(0);

  await page.getByTestId('run-experiment-button').click();
  await expect(page.getByTestId('current-test-panel')).toBeVisible({ timeout: 15000 });

  await page.reload();
  await expect(page.getByTestId('current-test-panel')).toBeVisible();
  await expect(page.getByTestId('run-experiment-button')).toBeDisabled();

  await page.getByTestId('reset-test-button').click();
  await expect(page.getByTestId('current-test-panel')).toHaveCount(0);
  await expect(page.getByTestId('run-experiment-button')).toBeEnabled();
});
