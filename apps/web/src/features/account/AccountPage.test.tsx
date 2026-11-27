import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { AuthContextValue } from '../auth/AuthContext.ts';
import { AuthContext } from '../auth/AuthContext.ts';
import { accountFixture, anonymousAuth } from '../../testing/authFixtures.ts';
import AccountNavigation from '../auth/AccountNavigation.tsx';
import AccountPage from './AccountPage.tsx';

const setup = (overrides: Partial<AuthContextValue> = {}) => {
  const apiFetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  const reloadUser = vi.fn().mockResolvedValue(undefined);
  const logout = vi.fn().mockResolvedValue(true);
  const onNavigate = vi.fn();
  render(
    <AuthContext.Provider value={{ ...anonymousAuth, status: 'authenticated', user: accountFixture,
      isAuthenticated: true, apiFetch, reloadUser, logout, ...overrides }}>
      <MemoryRouter initialEntries={['/account']}>
        <AccountNavigation onNavigate={onNavigate} />
        <Routes>
          <Route path="/account" element={<AccountPage />} />
          <Route path="/login" element={<p>Connexion requise</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return { user: userEvent.setup(), apiFetch, reloadUser, logout, onNavigate };
};

describe('AccountPage', () => {
  it('opens the account from the accessible icon and displays the real profile', async () => {
    const { user, onNavigate, logout } = setup();
    const link = screen.getByRole('link', { name: 'Mon compte' });
    expect(link).toHaveAttribute('href', '/account');
    expect(link).toHaveAttribute('aria-current', 'page');
    await user.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(logout).not.toHaveBeenCalled();
    expect(screen.getByTestId('account-name')).toHaveTextContent('Alice');
    expect(screen.getByTestId('account-email')).toHaveTextContent(accountFixture.email);
    expect(screen.queryByLabelText('Mot de passe actuel')).not.toBeInTheDocument();
  });

  it.each([
    ['  Camille  ', 'Camille'],
    ['', null],
  ])('saves the name %j through the authenticated API', async (input, expected) => {
    const { user, apiFetch, reloadUser } = setup();
    await user.click(screen.getByTestId('account-edit-name-button'));
    const field = screen.getByLabelText('Nom d’utilisateur');
    await user.clear(field);
    if (input) await user.type(field, input);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(apiFetch).toHaveBeenCalledWith('/users/me', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: expected }),
    });
    expect(reloadUser).toHaveBeenCalledOnce();
    expect(await screen.findByRole('status')).toHaveTextContent('a été enregistré');
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('retains the editor and reports an unsuccessful save', async () => {
    const apiFetch = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    const { user, reloadUser } = setup({ apiFetch });
    await user.click(screen.getByTestId('account-edit-name-button'));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('n’a pas pu être enregistré');
    expect(screen.getByLabelText('Nom d’utilisateur')).toHaveValue('Alice');
    expect(reloadUser).not.toHaveBeenCalled();
  });

  it('cancels edits without mutating the profile', async () => {
    const { user, apiFetch } = setup();
    await user.click(screen.getByTestId('account-edit-name-button'));
    await user.clear(screen.getByLabelText('Nom d’utilisateur'));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(apiFetch).not.toHaveBeenCalled();
    expect(screen.getByTestId('account-name')).toHaveTextContent('Alice');
  });

  it('requires explicit confirmation before deleting, then clears the session', async () => {
    const { user, apiFetch, logout } = setup();
    await user.click(screen.getByTestId('account-delete-button'));
    await user.click(screen.getByTestId('account-delete-submit'));
    expect(apiFetch).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Saisissez SUPPRIMER pour confirmer'), 'SUPPRIMER');
    await user.click(screen.getByTestId('account-delete-submit'));
    expect(apiFetch).toHaveBeenCalledWith('/users/me', { method: 'DELETE' });
    expect(logout).toHaveBeenCalledOnce();
    expect(await screen.findByRole('heading', { name: 'Votre compte a été supprimé.' })).toBeInTheDocument();
  });

  it('keeps the session and confirmation form if deletion fails', async () => {
    const apiFetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    const { user, logout } = setup({ apiFetch });
    await user.click(screen.getByTestId('account-delete-button'));
    await user.type(screen.getByLabelText('Saisissez SUPPRIMER pour confirmer'), 'SUPPRIMER');
    await user.click(screen.getByTestId('account-delete-submit'));
    expect(await screen.findByRole('alert')).toHaveTextContent('n’a pas pu être supprimé');
    expect(logout).not.toHaveBeenCalled();
    expect(screen.queryByTestId('account-deleted')).not.toBeInTheDocument();
  });

  it('uses the shared logout action from the account page', async () => {
    const { user, logout } = setup();
    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(logout).toHaveBeenCalledOnce();
  });

  it('redirects an anonymous visitor to login', () => {
    setup({ ...anonymousAuth });
    expect(screen.getByText('Connexion requise')).toBeInTheDocument();
    expect(screen.queryByTestId('account-page')).not.toBeInTheDocument();
  });

  it('waits for session restoration before redirecting', () => {
    setup({ ...anonymousAuth, status: 'loading', isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent('Vérification de votre session');
    expect(screen.queryByText('Connexion requise')).not.toBeInTheDocument();
  });

  it('offers session recovery when the service is unavailable', async () => {
    const reloadUser = vi.fn().mockResolvedValue(undefined);
    const { user } = setup({ ...anonymousAuth, status: 'unavailable', reloadUser });
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(reloadUser).toHaveBeenCalledOnce();
    expect(screen.queryByText('Connexion requise')).not.toBeInTheDocument();
  });
});
