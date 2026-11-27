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
