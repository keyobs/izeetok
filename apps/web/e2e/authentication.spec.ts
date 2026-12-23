import { mockAnalysisApi } from './analysisApiFixture.ts';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => { await mockAnalysisApi(context); });

test('anonymous landing and reload each inspect the session once without refresh', async ({ context, page }) => {
  const calls: string[] = [];
  expect(await context.cookies()).toEqual([]);
  await page.route('**/api/auth/**', async (route) => {
    calls.push(new URL(route.request().url()).pathname);
    await route.fulfill({ status: 204 });
  });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
  expect(calls).toEqual(['/api/auth/session']);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
  expect(calls).toEqual(['/api/auth/session', '/api/auth/session']);
  await page.getByRole('link', { name: 'Se connecter', exact: true }).click();
  await expect(page.getByRole('form', { name: 'Connexion', exact: true })).toBeVisible();
  expect(calls).toHaveLength(2);
  expect(await context.cookies()).toEqual([]);
});

test('landing → login: desktop columns, mobile switch and successful registration', async ({ page }) => {
  const account = { id: 'user-id', email: 'alice@example.test', name: null, isAdmin: false };
  await page.route('**/api/**', async (route) => {
    if (route.request().url().includes('/analysis/')) return route.fallback();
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
  await expect(page.getByRole('link', { name: 'Mon compte', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Mon compte', exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Mon compte.' })).toBeVisible();
  await expect(page.getByTestId('account-email')).toHaveValue(account.email);
  await expect(page.getByTestId('global-grid-form-wrapper')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('account: restores the profile, saves the name and confirms deletion', async ({ page }) => {
  let account = { id: 'account-user', email: 'alice@example.test', name: 'Alice', isAdmin: false };
  let deleted = false;
  await page.route('**/api/**', async (route) => {
    if (route.request().url().includes('/analysis/')) return route.fallback();
    const url = route.request().url();
    if (url.endsWith('/users/me') && route.request().method() === 'PATCH') {
      expect(route.request().postDataJSON()).toEqual({ name: 'Camille' });
      account = { ...account, name: 'Camille' };
      await route.fulfill({ json: account });
    } else if (url.endsWith('/users/me') && route.request().method() === 'DELETE') {
      deleted = true;
      await route.fulfill({ status: 204 });
    } else if (url.endsWith('/auth/logout')) {
      await route.fulfill({ status: 204 });
    } else if (url.endsWith('/auth/session') && !deleted) {
      await route.fulfill({ json: account });
    } else await route.fulfill({ status: 401, json: { error: 'Authentication required' } });
  });
  await page.goto('/account');
  await expect(page.getByTestId('account-name-input')).toHaveValue('Alice');
  await page.getByLabel('Nom d’utilisateur', { exact: true }).fill('Camille');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Votre nom d’utilisateur a été enregistré.');
  await expect(page.getByTestId('account-name-input')).toHaveValue('Camille');
  await page.reload();
  await expect(page.getByTestId('account-name-input')).toHaveValue('Camille');
  await page.getByTestId('account-delete-button').click();
  await expect(page.getByTestId('account-delete-button')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('form', { name: 'Supprimer mon compte', exact: true })).toBeVisible();
  await page.getByTestId('account-delete-submit').click();
  expect(deleted).toBe(false);
  await page.getByLabel('Saisissez SUPPRIMER pour confirmer').fill('SUPPRIMER');
  await page.getByTestId('account-delete-submit').click();
  await expect(page.getByTestId('account-deleted')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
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
    if (route.request().url().includes('/analysis/')) return route.fallback();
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
  await expect(page.getByRole('link', { name: 'Mon compte', exact: true })).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto('/evaluation');
  await expect(otherTab.getByRole('link', { name: 'Mon compte', exact: true })).toBeVisible();
  expired = true;
  await Promise.all([page.reload(), otherTab.reload()]);
  await expect(page.getByRole('link', { name: 'Mon compte', exact: true })).toBeVisible();
  await expect(otherTab.getByRole('link', { name: 'Mon compte', exact: true })).toBeVisible();
  expect(refreshes).toBe(1);
  await page.getByRole('link', { name: 'Mon compte', exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
  await expect(otherTab.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
});

test('account: validates the current password, changes it and invites the user to reconnect', async ({ page }) => {
  let signedIn = true;
  let changed = false;
  let refreshes = 0;
  await page.route('**/api/**', async (route) => {
    if (route.request().url().includes('/analysis/')) return route.fallback();
    const url = route.request().url();
    if (url.endsWith('/users/me/password')) {
      const input = route.request().postDataJSON();
      expect(input.newPassword).toBe('New-password-42');
      expect(Object.keys(input).sort()).toEqual(['currentPassword', 'newPassword']);
      if (input.currentPassword !== 'Old-password-42') {
        await route.fulfill({ status: 403, json: { error: 'Current password is incorrect' } });
        return;
      }
      changed = true;
      signedIn = false;
      await route.fulfill({ status: 204 });
    } else if (url.endsWith('/auth/session') && signedIn) {
      await route.fulfill({ json: { id: 'password-user', name: 'Alice', email: 'alice@example.test', isAdmin: false } });
    } else if (url.endsWith('/auth/logout')) {
      await route.fulfill({ status: 204 });
    } else {
      if (url.endsWith('/auth/refresh')) refreshes++;
      await route.fulfill({ status: 401, json: { error: 'Authentication required' } });
    }
  });
  await page.goto('/account');
  await page.getByLabel('Mot de passe actuel', { exact: true }).fill('Wrong-password');
  await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('New-password-42');
  await page.getByLabel('Confirmer le nouveau mot de passe', { exact: true }).fill('New-password-42');
  await page.getByTestId('account-save-password').click();
  await expect(page.getByRole('alert')).toContainText('actuel est incorrect');
  expect(refreshes).toBe(0);
  expect(changed).toBe(false);
  await expect(page.getByRole('link', { name: 'Mon compte', exact: true })).toBeVisible();
  await page.getByLabel('Mot de passe actuel', { exact: true }).fill('Old-password-42');
  await page.getByTestId('account-save-password').click();
  await expect(page.getByTestId('account-password-changed')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Se connecter', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Se reconnecter', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});
