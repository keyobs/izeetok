import { expect, test } from '@playwright/test';
import { mockAnalysisApi } from './analysisApiFixture.ts';

test.beforeEach(async ({ context }) => { await mockAnalysisApi(context); });

test('anonymous visitors are directed to login', async ({ page }) => {
  await page.route('**/api/auth/session', (route) => route.fulfill({ status: 204 }));
  await page.goto('/mes-grilles');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId('my-grids-page')).toHaveCount(0);
});

test('personal page is accessible through desktop and mobile navigation and reload', async ({ page }) => {
  await page.route('**/api/auth/session', (route) => route.fulfill({
    json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false },
  }));
  await page.route('**/api/users/me/grids?*', (route) => route.fulfill({ json: { items: [], hasMore: false } }));
  await page.goto('/account');
  await page.getByRole('link', { name: 'Mes grilles', exact: true }).click();
  await expect(page).toHaveURL(/\/mes-grilles$/);
  await expect(page.getByRole('heading', { name: 'Mes grilles', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mes grilles', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('global-grid-form-wrapper')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('my-grids-page')).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/account');
  await page.getByTestId('nav-toggle-button').click();
  await page.getByRole('link', { name: 'Mes grilles', exact: true }).click();
  await expect(page.getByTestId('my-grids-page')).toBeVisible();
  await expect(page.getByTestId('nav-toggle-button')).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

const fixtureGrid = {
  id: '44444444-4444-4444-8444-444444444444', name: 'Grille du vendredi', numbers: [3, 17, 28, 34, 46], stars: [2, 9],
  isFavorite: false, isPlayed: false, createdAt: '2026-12-04T10:00:00.000Z', updatedAt: '2026-12-04T10:00:00.000Z',
};

test('matches the Essential mockup and the Geometry page width, with working tooltips and inline editing', async ({ page }) => {
  let saved = { ...fixtureGrid };
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false } }));
  await page.route('**/api/users/me/grids**', (route) => {
    if (route.request().url().endsWith('/lookup')) return route.fulfill({ json: { item: null } });
    if (route.request().method() === 'PATCH') {
      saved = { ...saved, ...route.request().postDataJSON() };
      return route.fulfill({ json: saved });
    }
    return route.fulfill({ json: { items: [saved], hasMore: false } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/geometry');
  const geometryPage = page.getByTestId('geometry-page');
  await expect(geometryPage).toBeVisible();
  const geometryBounds = await geometryPage.evaluate((element) => { const bounds = element.getBoundingClientRect(); return { x: bounds.x, width: bounds.width }; });
  await page.goto('/mes-grilles');
  const bounds = await page.getByTestId('my-grids-page').boundingBox();
  expect(bounds!.x).toBe(geometryBounds.x); expect(bounds!.width).toBe(geometryBounds.width);
  const item = page.getByTestId('saved-grid-item');
  await expect(item.getByTestId('saved-grid-score-structure')).toBeVisible();
  const layout = await item.evaluate((element) => {
    const balls = element.querySelector('[data-testid="saved-grid-numbers"]')!.getBoundingClientRect();
    const scores = element.querySelector('[data-testid="saved-grid-scores"]')!.getBoundingClientRect();
    const meta = Array.from(element.querySelector('[data-testid="saved-grid-meta"]')!.children).map((child) => { const box = child.getBoundingClientRect(); return { center: box.y + box.height / 2, x: box.x, right: box.right, width: box.width, tag: child.tagName }; });
    return { gap: scores.x - balls.right, ballsHeight: balls.height, scoresHeight: scores.height, meta };
  });
  expect(layout.gap).toBe(50); expect(layout.ballsHeight).toBeGreaterThanOrEqual(layout.scoresHeight);
  const scoreBubble = await item.getByTestId('saved-grid-score-structure').evaluate((element) => {
    const meter = element.querySelector('[role="meter"]')!.getBoundingClientRect();
    const circle = element.querySelector('svg')!.getBoundingClientRect();
    return { meterWidth: meter.width, circleWidth: circle.width, centerOffset: Math.abs(meter.x + meter.width / 2 - circle.x - circle.width / 2) };
  });
  expect(scoreBubble.circleWidth).toBe(scoreBubble.meterWidth);
  expect(scoreBubble.centerOffset).toBeLessThan(1);
  expect(layout.meta[0].center).toBeCloseTo(layout.meta[1].center, 0); expect(layout.meta[1].center).toBeCloseTo(layout.meta[2].center, 0);
  expect(layout.meta.map((child) => child.tag)).toEqual(['TIME', 'INPUT', 'BUTTON', 'BUTTON']);
  expect(layout.meta[1].x - layout.meta[0].right).toBe(18);
  expect(layout.meta[2].x - layout.meta[1].right).toBe(18);
  await expect(item.getByTestId('saved-grid-meta').getByTestId('saved-grid-favorite-toggle')).toBeVisible();
  await expect(item.getByTestId('saved-grid-save')).toHaveCount(0);
  await item.getByTestId('saved-grid-score-structure').click();
  await expect(page.getByRole('tooltip')).toContainText('ne mesure pas les chances de gagner');
  await page.keyboard.press('Escape');
  await item.getByTestId('saved-grid-collapse').click();
  await expect(item.getByText('À venir', { exact: true })).toBeVisible();
  await item.getByTestId('saved-grid-edit').click();
  await expect(item.getByTestId('saved-grid-name')).toBeFocused();
  await item.getByTestId('saved-grid-name').fill('Ma grille');
  await item.getByTestId('saved-number-4').fill('50');
  await item.getByTestId('saved-grid-favorite').check();
  await item.getByTestId('saved-grid-played').check();
  await item.getByTestId('saved-grid-save').click();
  await expect(item.getByTestId('saved-grid-name')).toHaveValue('Ma grille');
  await expect(item.getByTestId('saved-grid-name')).toHaveAttribute('readonly');
  await expect(item.getByTestId('saved-grid-favorite-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(item.getByTestId('saved-grid-favorite-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('saved-grid-numbers')).toContainText('50');
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(item.getByTestId('saved-grid-score-structure')).toBeVisible();
  const mobile = await item.evaluate((element) => {
    const balls = element.querySelector('[data-testid="saved-grid-numbers"]')!.getBoundingClientRect();
    const scores = element.querySelector('[data-testid="saved-grid-scores"]')!.getBoundingClientRect();
    return { nextRow: scores.y >= balls.bottom, overflow: document.documentElement.scrollWidth > window.innerWidth };
  });
  expect(mobile.nextRow).toBe(true); expect(mobile.overflow).toBe(false);
  await item.getByTestId('saved-grid-edit').click();
  await expect(item.getByTestId('saved-grid-played')).toBeChecked();
  await item.getByTestId('saved-grid-favorite').uncheck();
  await item.getByTestId('saved-grid-played').uncheck();
  await item.getByTestId('saved-grid-save').click();
  await expect(item.getByTestId('saved-grid-favorite-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test.describe('narrow touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 812 } });
  test('keeps the numbers, collapse and score row separated', async ({ page }) => {
    await page.route('**/api/auth/session', (route) => route.fulfill({ json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false } }));
    await page.route('**/api/users/me/grids**', (route) => route.fulfill({ json: { items: [fixtureGrid], hasMore: false } }));
    await page.goto('/mes-grilles');
    const item = page.getByTestId('saved-grid-item');
    await expect(item.getByTestId('saved-grid-score-structure')).toBeVisible();
    const layout = await item.evaluate((element) => {
      const balls = element.querySelector('[data-testid="saved-grid-numbers"]')!.getBoundingClientRect();
      const toggle = element.querySelector('[data-testid="saved-grid-collapse"]')!.getBoundingClientRect();
      const scores = element.querySelector('[data-testid="saved-grid-scores"]')!.getBoundingClientRect();
      return { nextRow: scores.y >= balls.bottom, separated: balls.right <= toggle.x, overflow: document.documentElement.scrollWidth > window.innerWidth };
    });
    expect(layout).toEqual({ nextRow: true, separated: true, overflow: false });
  });
});

test('adds a grid with GridForm and the Enregistrer button on its right', async ({ page }) => {
  let items: typeof fixtureGrid[] = [];
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false } }));
  await page.route('**/api/users/me/grids**', (route) => {
    if (route.request().url().endsWith('/lookup')) return route.fulfill({ json: { item: null } });
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ numbers: fixtureGrid.numbers, stars: fixtureGrid.stars });
      items = [{ ...fixtureGrid }];
      return route.fulfill({ status: 201, json: items[0] });
    }
    return route.fulfill({ json: { items, hasMore: false } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/mes-grilles');
  const form = page.getByTestId('saved-grid-create-form');
  const button = form.getByRole('button', { name: 'Enregistrer', exact: true });
  const layout = await form.evaluate((element) => {
    const fields = element.querySelectorAll('fieldset');
    const stars = fields[1].getBoundingClientRect();
    const save = element.querySelector('[data-testid="saved-grid-create"]')!.getBoundingClientRect();
    return { right: save.x > stars.right, sameRow: save.y < stars.bottom && save.bottom > stars.y };
  });
  expect(layout).toEqual({ right: true, sameRow: true });
  for (const [index, value] of fixtureGrid.numbers.entries()) await form.getByTestId(`number-input-${index}`).fill(String(value));
  for (const [index, value] of fixtureGrid.stars.entries()) await form.getByTestId(`star-input-${index}`).fill(String(value));
  await button.click();
  await expect(page.getByTestId('saved-grid-item')).toHaveCount(1);
  await expect(page.getByRole('status').filter({ hasText: 'Grille enregistrée.' })).toBeVisible();
  await expect(form.getByTestId('number-input-0')).toHaveValue('');
  await expect(form.getByTestId('star-input-0')).toHaveValue('');
  await page.reload();
  await expect(page.getByTestId('saved-grid-item')).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 812 });
  await expect(button).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('clover adds and removes the current GridForm selection and stays synchronized with Mes grilles', async ({ page }) => {
  let items: typeof fixtureGrid[] = [];
  let additions = 0;
  let removals = 0;
  await page.addInitScript((grid) => localStorage.setItem('izeetok:evaluated-grid', JSON.stringify(grid)), { numbers: fixtureGrid.numbers, stars: fixtureGrid.stars });
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false } }));
  await page.route('**/api/users/me/grids**', (route) => {
    if (route.request().url().endsWith('/lookup')) return route.fulfill({ json: { item: items[0] ?? null } });
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ numbers: fixtureGrid.numbers, stars: fixtureGrid.stars });
      additions += 1; items = [{ ...fixtureGrid }];
      return route.fulfill({ status: 201, json: items[0] });
    }
    if (route.request().method() === 'DELETE') {
      expect(route.request().url()).toContain(fixtureGrid.id);
      removals += 1; items = [];
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: { items, hasMore: false } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/evaluation');
  const clover = page.getByTestId('grid-collection-toggle');
  await expect(clover).toBeEnabled();
  await expect(clover).toHaveAttribute('aria-pressed', 'false');
  const position = await clover.evaluate((button) => {
    const box = button.getBoundingClientRect();
    const stars = document.querySelector('[data-testid="star-input-1"]')!.closest('fieldset')!.getBoundingClientRect();
    const revert = document.querySelector('[data-testid="grid-form-revert"]')!.getBoundingClientRect();
    const submit = document.querySelector('[data-testid="global-grid-submit"]')!.getBoundingClientRect();
    // revert | save
    // update |
    return { afterStars: revert.x > stars.right, besideRevert: box.y === revert.y && box.x > revert.right, updateBelowRevert: submit.x === revert.x && submit.y >= revert.bottom };
  });
  expect(position).toEqual({ afterStars: true, besideRevert: true, updateBelowRevert: true });
  await clover.click();
  await expect(clover).toHaveAttribute('aria-pressed', 'true');
  expect(additions).toBe(1);
  await page.getByRole('link', { name: 'Mes grilles', exact: true }).click();
  await expect(page.getByTestId('saved-grid-item')).toHaveCount(1);
  await page.getByRole('link', { name: 'Évaluation', exact: true }).click();
  await expect(clover).toBeEnabled();
  await expect(clover).toHaveAttribute('aria-pressed', 'true');
  await clover.focus();
  await page.keyboard.press('Enter');
  await expect(clover).toHaveAttribute('aria-pressed', 'false');
  expect(removals).toBe(1);
  await page.getByRole('link', { name: 'Mes grilles', exact: true }).click();
  await expect(page.getByTestId('saved-grids-empty')).toBeVisible();
});

test('crowns persist favorites and the filter can be cleared after its last match is removed', async ({ page }) => {
  let items = [{ ...fixtureGrid }, { ...fixtureGrid, id: '55555555-5555-4555-8555-555555555555', name: 'Autre grille', isFavorite: true }];
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false } }));
  await page.route('**/api/users/me/grids**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/lookup')) return route.fulfill({ json: { item: null } });
    if (route.request().method() === 'PATCH') {
      const saved = items.find((item) => url.pathname.endsWith(item.id))!;
      expect(route.request().postDataJSON()).toEqual({ isFavorite: !saved.isFavorite });
      const updated = { ...saved, isFavorite: !saved.isFavorite, updatedAt: new Date().toISOString() };
      items = [updated, ...items.filter((item) => item.id !== saved.id)];
      return route.fulfill({ json: updated });
    }
    return route.fulfill({ json: { items: url.searchParams.get('isFavorite') === 'true' ? items.filter((item) => item.isFavorite) : items, hasMore: false } });
  });
  await page.goto('/mes-grilles');
  const filter = page.getByTestId('saved-grids-favorites-filter');
  await expect(page.getByTestId('saved-grid-item')).toHaveCount(2);
  await page.getByTestId('saved-grid-favorite-toggle').first().click();
  await expect(page.getByTestId('saved-grid-favorite-toggle').first()).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('saved-grid-favorite-toggle').first()).toHaveAttribute('aria-pressed', 'true');
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('saved-grid-favorite-toggle').first().click();
  await expect(page.getByTestId('saved-grid-item')).toHaveCount(1);
  await page.getByTestId('saved-grid-favorite-toggle').click();
  await expect(page.getByTestId('saved-grids-empty')).toHaveText('Aucune grille favorite.');
  await page.setViewportSize({ width: 320, height: 812 });
  await filter.click();
  await expect(page.getByTestId('saved-grid-item')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
