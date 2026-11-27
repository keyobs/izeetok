import { expect, test } from '@playwright/test';

test('landing → login: desktop columns, mobile switch and successful registration', async ({ page }) => {
  const account = { id: 'user-id', email: 'alice@example.test', name: null, isAdmin: false };
  await page.route('**/api/**', async (route) => {
    if (route.request().url().endsWith('/auth/register')) {
      expect(route.request().postDataJSON()).toEqual({ email: account.email, password: 'Rivage42' });
      await route.fulfill({ status: 201, json: account });
    } else {
      await route.fulfill({ status: 401, json: { error: 'Authentication required' } });
    }
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Se connecter', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId('global-grid-form-wrapper')).toHaveCount(0);
  await expect(page.getByRole('form', { name: 'Connexion', exact: true })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Inscription', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Autres modes de connexion' })).toHaveCount(0);
  const lastLink = await page.getByRole('link', { name: 'Tirages', exact: true }).boundingBox();
  const signIn = await page.getByRole('link', { name: 'Se connecter', exact: true }).boundingBox();
  expect(signIn!.x - (lastLink!.x + lastLink!.width)).toBeLessThanOrEqual(32);

  await page.setViewportSize({ width: 320, height: 800 });
  await expect(page.getByRole('form', { name: 'Connexion', exact: true })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Inscription', exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Inscription', exact: true }).click();
  await expect(page.getByRole('form', { name: 'Connexion', exact: true })).toBeHidden();
  const registration = page.getByRole('form', { name: 'Inscription', exact: true });
  await expect(registration).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await registration.getByLabel('Adresse e-mail').fill(account.email);
  await registration.getByLabel('Mot de passe', { exact: true }).fill('Rivage42');
  await registration.getByLabel('Confirmer le mot de passe', { exact: true }).fill('Rivage42');
  await registration.getByRole('button', { name: 'Créer mon compte', exact: true }).click();
  await expect(page).toHaveURL(/\/evaluation$/);
  await expect(page.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
});

test('shared cookies: two tabs recover through one refresh and log out together', async ({ context, page }) => {
  const account = { id: 'shared-user', email: 'shared@example.test', name: 'Shared', isAdmin: false };
  let authenticated = false;
  let expired = false;
  let generation = 1;
  let refreshes = 0;
  const metadata = () => ({
    'X-Access-Expires-At': new Date(Date.now() + 12 * 3_600_000).toISOString(),
    'X-Session-Expires-At': new Date(Date.now() + 30 * 86_400_000).toISOString(),
    'X-Server-Time': new Date().toISOString(),
  });
  await context.route('**/api/**', async (route) => {
    const url = route.request().url();
    const currentCookie = route.request().headers().cookie?.split(';').some((part) => part.trim() === `test_session=${generation}`);
    if (url.endsWith('/auth/login')) {
      authenticated = true;
      await route.fulfill({ json: account, headers: { ...metadata(), 'Set-Cookie': `test_session=${generation}; Path=/; HttpOnly` } });
    } else if (url.endsWith('/auth/session') && authenticated && !expired && currentCookie) {
      await route.fulfill({ json: account, headers: metadata() });
    } else if (url.endsWith('/auth/refresh') && authenticated && currentCookie) {
      refreshes++;
      generation++;
      expired = false;
      // Reserve the token before returning the new cookie: a second old-token POST would fail.
      await new Promise((resolve) => setTimeout(resolve, 100));
      await route.fulfill({ status: 204, headers: { ...metadata(), 'Set-Cookie': `test_session=${generation}; Path=/; HttpOnly` } });
    } else if (url.endsWith('/auth/logout')) {
      authenticated = false;
      await route.fulfill({ status: 204, headers: { 'Set-Cookie': 'test_session=; Path=/; Max-Age=0; HttpOnly' } });
    } else await route.fulfill({ status: 401, json: { error: 'Authentication required' } });
  });
  await page.goto('/login');
  const login = page.getByRole('form', { name: 'Connexion', exact: true });
  await login.getByLabel('Adresse e-mail').fill(account.email);
  await login.getByLabel('Mot de passe', { exact: true }).fill('Rivage42');
  await login.getByRole('button', { name: 'Me connecter', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto('/evaluation');
  await expect(otherTab.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
  expired = true;
  await Promise.all([page.reload(), otherTab.reload()]);
  await expect(page.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
  await expect(otherTab.getByRole('button', { name: 'Se déconnecter', exact: true })).toBeVisible();
  expect(refreshes).toBe(1);
  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
  await expect(otherTab.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
});
