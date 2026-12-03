import { mockAnalysisApi } from './analysisApiFixture.ts';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => { await mockAnalysisApi(context); });

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.request().url().includes('/analysis/') ? route.fallback() : route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
  await page.addInitScript(() => {
    localStorage.setItem('izeetok:evaluated-grid', JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));
  });
});

test('shares completed Discovery across navigation and keeps all scatter points accessible', async ({ page }) => {
  let workers = 0;
  page.on('worker', (worker) => { if (worker.url().includes('discovery.worker')) workers += 1; });
  await page.goto('/geometry');
  await expect(page.getByTestId('nearest-neighbors')).toBeVisible();
  await expect(page.getByTestId('scatter-points')).toHaveCount(2);
  const historicalCount = await page.getByTestId('scatter-point').count() / 2;
  expect(historicalCount).toBeGreaterThan(0);

  // Every original historical point must stay inside its chart after scaling.
  expect(await page.getByTestId('scatter-point').evaluateAll((points) => points.every((point) => {
    if (!(point instanceof SVGElement)) return false;
    const circle = point.getBoundingClientRect();
    const svg = point.ownerSVGElement?.getBoundingClientRect();
    return svg && circle.x + circle.width / 2 >= svg.x && circle.x + circle.width / 2 <= svg.right
      && circle.y + circle.height / 2 >= svg.y && circle.y + circle.height / 2 <= svg.bottom;
  }))).toBe(true);
  const layer = page.getByTestId('scatter-points').first();
  await layer.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tooltip', { name: /Somme/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip', { name: /Somme/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Discovery', exact: true }).click();
  await expect(page.getByTestId('family-card').first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId('scatter-point')).toHaveCount(historicalCount);
  expect(workers).toBeGreaterThan(0);
  // StrictMode can cancel an initial mount; completed results must survive returns.
  const completedWorkers = workers;
  const families = await page.getByTestId('familles').textContent();
  await page.getByRole('link', { name: 'Géométrie', exact: true }).click();
  await expect(page.getByTestId('nearest-neighbors')).toBeVisible();
  await page.getByRole('link', { name: 'Discovery', exact: true }).click();
  await expect(page.getByTestId('familles')).toHaveText(families ?? '');
  await expect(page.getByTestId('discovery-skeleton')).toHaveCount(0);
  expect(workers).toBe(completedWorkers);
});

test('allows navigation while Discovery is loading and retries a worker failure', async ({ page }) => {
  let fail = true;
  let releaseWorker = () => {};
  const workerMayLoad = new Promise<void>((resolve) => { releaseWorker = resolve; });
  page.on('close', releaseWorker);
  await page.route('**/discovery.worker*', async (route) => {
    if (fail) return route.fulfill({ status: 500, body: 'Worker unavailable' });
    await workerMayLoad;
    return route.continue();
  });
  await page.goto('/discovery');
  await expect(page.getByTestId('data-load-error')).toBeVisible();
  await expect(page.getByTestId('data-load-error')).toContainText('Discovery');
  fail = false;
  await page.getByTestId('data-load-error-retry-button').click();
  await expect(page.getByTestId('discovery-skeleton')).toBeVisible();
  await page.getByRole('link', { name: 'Évaluation', exact: true }).click();
  await expect(page.getByTestId('evaluation-results')).toBeVisible();
  releaseWorker();
  await page.getByRole('link', { name: 'Discovery', exact: true }).click();
  await expect(page.getByTestId('family-card').first()).toBeVisible({ timeout: 15000 });
});
