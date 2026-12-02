import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { accountFixture as account, sessionResponse } from '../../../testing/authFixtures.ts';
import { LOGOUT_PENDING_KEY } from '../sessionCoordination.ts';
import AuthProvider from '../AuthProvider.tsx';
import LoginPage from '../LoginPage.tsx';
import AccountNavigation from '../AccountNavigation.tsx';
import AccountPage from '../../account/AccountPage.tsx';

const password = 'Rivage42';
const setup = async (handle: (url: string) => Response = () => sessionResponse(), authenticated = false) => {
  const fetchMock = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/session')) return authenticated ? sessionResponse() : new Response('{}', { status: 401 });
    if (url.endsWith('/auth/refresh')) return new Response('{}', { status: 401 });
    return handle(url);
  });
  vi.stubGlobal('fetch', fetchMock);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}>
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <AccountNavigation onNavigate={() => {}} />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/evaluation" element={<p>Votre laboratoire</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  </QueryClientProvider>);
  await screen.findByRole('link', { name: authenticated ? 'Mon compte' : 'Se connecter' });
  return { user: userEvent.setup(), queryClient, fetchMock };
};

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

describe('LoginPage with shared authentication context', () => {
  it('authenticates through cookies, returns to the lab and updates navigation', async () => {
    const { user, fetchMock } = await setup();
    const form = within(screen.getByRole('form', { name: 'Connexion' }));
    await user.type(form.getByLabelText('Adresse e-mail'), account.email);
    await user.type(form.getByLabelText('Mot de passe', { exact: true }), password);
    await user.click(form.getByRole('button', { name: 'Me connecter' }));
    expect(await screen.findByText('Votre laboratoire')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '/account');
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      method: 'POST', credentials: 'include', body: JSON.stringify({ email: account.email, password }),
    }));
  });

  it('does not register mismatched passwords and accepts an omitted username', async () => {
    const { user, fetchMock } = await setup();
    await user.click(screen.getByRole('button', { name: 'Inscription' }));
    const form = within(screen.getByRole('form', { name: 'Inscription' }));
    await user.type(form.getByLabelText('Adresse e-mail'), account.email);
    await user.type(form.getByLabelText('Mot de passe', { exact: true }), password);
    await user.type(form.getByLabelText('Confirmer le mot de passe'), 'Une autre phrase de passe');
    await user.click(form.getByRole('button', { name: 'Créer mon compte' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Les mots de passe ne correspondent pas.');
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/auth/register'))).toBe(false);
    await user.clear(form.getByLabelText('Confirmer le mot de passe'));
    await user.type(form.getByLabelText('Confirmer le mot de passe'), password);
    await user.click(form.getByRole('button', { name: 'Créer mon compte' }));
    expect(await screen.findByText('Votre laboratoire')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({
      credentials: 'include', body: JSON.stringify({ email: account.email, password }),
    }));
  });

  it.each([
    [401, 'Adresse e-mail ou mot de passe incorrect.'],
    [429, 'Trop de tentatives.'],
    [500, 'La demande a échoué.'],
  ])('shows a useful error for HTTP %s without refreshing the credentials request', async (status, message) => {
    const { user, fetchMock } = await setup(() => new Response('{}', { status }));
    const before = fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh')).length;
    const form = within(screen.getByRole('form', { name: 'Connexion' }));
    await user.type(form.getByLabelText('Adresse e-mail'), account.email);
    await user.type(form.getByLabelText('Mot de passe', { exact: true }), password);
    await user.click(form.getByRole('button', { name: 'Me connecter' }));
    expect(await form.findByRole('alert')).toHaveTextContent(message);
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(before);
  });

  it('hides unavailable social sign-in options', async () => {
    await setup();
    for (const provider of ['Google', 'Apple', 'Microsoft']) expect(screen.queryByText(provider)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Créez votre compte pour sauvegarder vos explorations' })).toBeInTheDocument();
  });

  it('clears local authentication and cached data even if server logout fails, then allows retry', async () => {
    let attempts = 0;
    const { user, queryClient } = await setup(() => new Response(null, { status: ++attempts === 1 ? 503 : 204 }), true);
    queryClient.setQueryData(['private-user-data'], { secret: 'old account' });
    await user.click(screen.getByRole('link', { name: 'Mon compte' }));
    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Déconnexion locale effectuée');
    expect(await screen.findByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
    expect(queryClient.getQueryData(['private-user-data'])).toBeUndefined();
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBe('1');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull());
  });
});
