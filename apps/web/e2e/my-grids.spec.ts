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

test('saved grids: create, edit numbers and statuses, reload and inspect score tooltips', async ({ page }) => {
  const saved = {
    id: '44444444-4444-4444-8444-444444444444', name: 'Friday', numbers: [1, 2, 3, 4, 5], stars: [1, 2],
    isFavorite: false, isPlayed: false, createdAt: '2026-12-08T10:00:00.000Z', updatedAt: '2026-12-08T10:00:00.000Z',
  };
  let items: typeof saved[] = [];
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: { id: 'my-grids-user', email: 'alice@example.test', name: 'Alice', isAdmin: false } }));
  await page.route('**/api/users/me/grids**', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { items, hasMore: false } });
    if (route.request().method() === 'POST') {
      items = [{ ...saved, ...route.request().postDataJSON() }];
      return route.fulfill({ status: 201, json: items[0] });
    }
    items = [{ ...items[0], ...route.request().postDataJSON() }];
    return route.fulfill({ json: items[0] });
  });
  await page.goto('/mes-grilles');
  await expect(page.getByTestId('saved-grids-empty')).toBeVisible();
  await page.getByTestId('saved-grid-create').click();
  await page.getByTestId('saved-grid-name').fill('Friday');
  for (const [index, value] of saved.numbers.entries()) await page.getByTestId(`saved-number-${index}`).fill(String(value));
  for (const [index, value] of saved.stars.entries()) await page.getByTestId(`saved-star-${index}`).fill(String(value));
  await page.getByTestId('saved-grid-save').click();
  await expect(page.getByTestId('saved-grid-title')).toHaveText('Friday');
  await page.getByTestId('saved-grid-edit').click();
  await page.getByTestId('saved-grid-name').fill('Favorite Friday');
  await page.getByTestId('saved-number-0').fill('50');
  await page.getByTestId('saved-grid-favorite').check();
  await page.getByTestId('saved-grid-played').check();
  await page.getByTestId('saved-grid-save').click();
  await expect(page.getByTestId('saved-grid-title')).toHaveText('Favorite Friday');
  await expect(page.getByTestId('saved-grid-favorite-badge')).toBeVisible();
  await expect(page.getByTestId('saved-grid-played-badge')).toBeVisible();
  await expect(page.getByTestId('saved-grid-numbers')).toContainText('50');
  await page.reload();
  await expect(page.getByTestId('saved-grid-title')).toHaveText('Favorite Friday');
  await page.getByTestId('saved-grid-score-structure').click();
  await expect(page.getByRole('tooltip')).toContainText('ne mesure pas les chances de gagner');
  await page.keyboard.press('Escape');
  await page.getByTestId('saved-grid-collapse').click();
  await expect(page.getByText('À venir', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByTestId('saved-grid-edit').click();
  await page.getByTestId('saved-grid-favorite').uncheck();
  await page.getByTestId('saved-grid-played').uncheck();
  await page.getByTestId('saved-grid-save').click();
  await expect(page.getByTestId('saved-grid-favorite-badge')).toHaveCount(0);
  await expect(page.getByTestId('saved-grid-played-badge')).toHaveCount(0);
});
