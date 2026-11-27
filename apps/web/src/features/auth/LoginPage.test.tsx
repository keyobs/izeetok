import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { accountQueryKey } from './authClient.ts';
import LoginPage from './LoginPage.tsx';
import AccountNavigation from './AccountNavigation.tsx';

const account = { id: 'user-id', email: 'alice@example.test', name: 'Alice', isAdmin: false };
const password = 'Rivage42';
const setup = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(accountQueryKey, null);
  render(<QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={['/login']}>
      <AccountNavigation onNavigate={() => {}} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/evaluation" element={<p>Votre laboratoire</p>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>);
  return { user: userEvent.setup(), queryClient };
};

afterEach(() => { vi.unstubAllGlobals(); });

describe('LoginPage', () => {
  it('authenticates through cookies, returns to the lab and updates navigation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(account), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { user } = setup();
    const form = within(screen.getByRole('form', { name: 'Connexion' }));
    await user.type(form.getByLabelText('Adresse e-mail'), account.email);
    await user.type(form.getByLabelText('Mot de passe', { exact: true }), password);
    await user.click(form.getByRole('button', { name: 'Me connecter' }));
    expect(await screen.findByText('Votre laboratoire')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      method: 'POST', credentials: 'include', body: JSON.stringify({ email: account.email, password }),
    }));
  });

  it('does not register mismatched passwords and accepts an omitted username', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(account), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Inscription' }));
    expect(screen.getByRole('button', { name: 'Inscription' })).toHaveAttribute('aria-pressed', 'true');
    const form = within(screen.getByRole('form', { name: 'Inscription' }));
    await user.type(form.getByLabelText('Adresse e-mail'), account.email);
    await user.type(form.getByLabelText('Mot de passe', { exact: true }), password);
    await user.type(form.getByLabelText('Confirmer le mot de passe'), 'Une autre phrase de passe');
    await user.click(form.getByRole('button', { name: 'Créer mon compte' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Les mots de passe ne correspondent pas.');
    expect(fetchMock).not.toHaveBeenCalled();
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
  ])('shows a useful error for HTTP %s without leaving login', async (status, message) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })));
    const { user } = setup();
    const form = within(screen.getByRole('form', { name: 'Connexion' }));
    await user.type(form.getByLabelText('Adresse e-mail'), account.email);
    await user.type(form.getByLabelText('Mot de passe', { exact: true }), password);
    await user.click(form.getByRole('button', { name: 'Me connecter' }));
    expect(await form.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
  });

  it('hides unavailable social sign-in options and their availability notice', () => {
    setup();
    for (const provider of ['Google', 'Apple', 'Microsoft']) {
      expect(screen.queryByRole('link', { name: `Continuer avec ${provider}` })).not.toBeInTheDocument();
      expect(screen.queryByText(provider)).not.toBeInTheDocument();
    }
    expect(screen.queryByText(/disponibles prochainement/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Créez votre compte pour sauvegarder vos explorations' })).toBeInTheDocument();
  });

  it('keeps a failed logout authenticated and clears the account after success', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const { user, queryClient } = setup();
    queryClient.setQueryData(accountQueryKey, account);
    await user.click(await screen.findByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Déconnexion impossible');
    expect(queryClient.getQueryData(accountQueryKey)).toEqual(account);
    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    await waitFor(() => expect(queryClient.getQueryData(accountQueryKey)).toBeNull());
    expect(await screen.findByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
  });
});
