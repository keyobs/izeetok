import { mockAnalysisApi } from './analysisApiFixture.ts';
import { createAnalysisFetch } from '../src/testing/analysisApiFixture.ts';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => { await mockAnalysisApi(context); });

test('saisie -> évaluation -> géométrie', async ({ page }) => {
  await page.goto('/evaluation');

  const numbers = [3, 7, 19, 31, 42];
  const stars = [2, 9];
  for (const [index, value] of numbers.entries()) {
    await page.getByTestId(`number-input-${index}`).fill(String(value));
  }
  for (const [index, value] of stars.entries()) {
    await page.getByTestId(`star-input-${index}`).fill(String(value));
  }
  await page.getByTestId('global-grid-submit').click();

  await expect(page.getByTestId('evaluation-results')).toBeVisible();
  await expect(page.getByTestId('score-card')).toHaveCount(4);
  await expect(page.getByTestId('variations').locator('li')).toHaveCount(3);
  await expect(page.getByTestId('non-predictive-disclaimer')).toBeVisible();

  await page.getByRole('link', { name: 'Géométrie' }).click();

  await expect(page).toHaveURL(/\/geometry$/);
  await expect(page.getByTestId('gap-map')).toBeVisible();
  await expect(page.getByTestId('neighbor-row').first()).toBeVisible();
  await expect(page.getByTestId('non-predictive-disclaimer')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.querySelector('nav')!.getBoundingClientRect().height + 200));
  await expect(page.getByTestId('grid-metrics-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(async () => (await page.getByTestId('grid-metrics-panel').boundingBox())?.height).toBe(0);
  // Show the whole dashboard: hovering must not scroll, which would fold the
  // sticky grid and move the charts away from the pointer.
  await page.setViewportSize({ width: 1440, height: 1400 });
  await expect(page.getByTestId('grid-metrics-toggle')).toHaveAttribute('aria-expanded', 'true');
  for (const chartId of ['scatter-sum-amplitude', 'scatter-sum-stddev']) {
    const chart = page.getByTestId(chartId);
    await chart.getByTestId('reference-point').hover();
    const tooltip = chart.getByRole('tooltip');
    await expect(tooltip).toContainText(`Numéros : ${numbers.join(' · ')}`);
    await expect(tooltip).toContainText(`Étoiles : ${stars.join(' · ')}`);
  }
});


test('les nuages affichent les mesures et la grille du point survolé ou parcouru au clavier', async ({ page }) => {
  const draws = createAnalysisFetch().dataset.draws;
  await page.goto('/geometry');
  for (const [chartId, measure] of [
    ['scatter-sum-amplitude', 'Amplitude'],
    ['scatter-sum-stddev', 'Écart-type'],
  ]) {
    const chart = page.getByTestId(chartId);
    const points = chart.getByTestId('scatter-points');
    await expect(points).toBeVisible();
    await points.focus();
    const tooltip = chart.getByRole('tooltip');
    await expect(tooltip).toContainText('Somme :');
    await expect(tooltip).toContainText(`${measure} :`);
    await expect(tooltip).toContainText(`Numéros : ${draws[0].numbers.join(' · ')}`);
    await expect(tooltip).toContainText(`Étoiles : ${draws[0].stars.join(' · ')}`);
    await points.press('ArrowRight');
    await expect(tooltip).toContainText(`Numéros : ${draws[1].numbers.join(' · ')}`);
    await expect(tooltip).toContainText(`Étoiles : ${draws[1].stars.join(' · ')}`);
    await points.press('Escape');
    await expect(tooltip).toHaveCount(0);
    await points.blur();
    await chart.getByTestId('scatter-point').last().hover();
    await expect(tooltip).toContainText(`Numéros : ${draws[draws.length - 1].numbers.join(' · ')}`);
    await expect(tooltip).toContainText(`Étoiles : ${draws[draws.length - 1].stars.join(' · ')}`);
  }
});

test('sans grille saisie, aucun repère ; Échap ferme la bulle puis le graphique agrandi', async ({ page }) => {
  await page.goto('/geometry');
  await expect(page.getByTestId('reference-point')).toHaveCount(2);
  await page.getByTestId('reference-source-custom').click();
  await expect(page.getByTestId('custom-grid-empty')).toBeVisible();
  await expect(page.getByTestId('reference-point')).toHaveCount(0);
  await expect(page.getByTestId('scatter-points')).toHaveCount(2);

  await page.getByTestId('scatter-sum-amplitude-expand').click();
  const dialog = page.getByRole('dialog', { name: 'Somme × amplitude' });
  await dialog.getByTestId('scatter-points').focus();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
