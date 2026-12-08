import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { AuthContextValue } from '../auth/AuthContext.ts';
import { AuthContext } from '../auth/AuthContext.ts';
import { accountFixture, anonymousAuth } from '../../testing/authFixtures.ts';
import MyGridsPage from './MyGridsPage.tsx';

const renderPage = (auth: AuthContextValue = anonymousAuth) => render(
  <AuthContext.Provider value={auth}>
    <MemoryRouter initialEntries={['/mes-grilles']}>
      <Routes>
        <Route path="/mes-grilles" element={<MyGridsPage />} />
        <Route path="/login" element={<h1>Connexion</h1>} />
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>,
);

describe('MyGridsPage', () => {
  it('redirects anonymous visitors to login', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
  });

  it('waits for session restoration before granting access', () => {
    renderPage({ ...anonymousAuth, status: 'loading', isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent('Vérification de votre session');
    expect(screen.queryByTestId('my-grids-page')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Connexion' })).not.toBeInTheDocument();
  });

  it('allows retrying an unavailable session without redirecting', async () => {
    const reloadUser = vi.fn(async () => {});
    renderPage({ ...anonymousAuth, status: 'unavailable', reloadUser });
    await userEvent.setup().click(screen.getByTestId('my-grids-session-retry'));
    expect(reloadUser).toHaveBeenCalledOnce();
    expect(screen.queryByRole('heading', { name: 'Connexion' })).not.toBeInTheDocument();
  });

  it('shows the personal page for an authenticated user', () => {
    renderPage({ ...anonymousAuth, status: 'authenticated', isAuthenticated: true, user: accountFixture });
    expect(screen.getByRole('heading', { name: 'Mes grilles' })).toBeInTheDocument();
    expect(screen.getByTestId('my-grids-page')).toHaveTextContent('Votre espace personnel');
  });
});
