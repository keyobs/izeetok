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
