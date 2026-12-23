import { createAnalysisFetch } from '../testing/analysisApiFixture.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '../features/auth/AuthContext.ts';
import { anonymousAuth } from '../testing/authFixtures.ts';
import EvaluatedGridProvider from '../providers/EvaluatedGridProvider.tsx';
import AppLayout from './AppLayout.tsx';

const STORAGE_KEY = 'izeetok:evaluated-grid';

const renderLayout = (path = '/') => {
  const client = new QueryClient();
  const router = createMemoryRouter([{ path: '*', element: <AppLayout /> }], { initialEntries: [path] });
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={anonymousAuth}>
        <EvaluatedGridProvider>
          <RouterProvider router={router} />
        </EvaluatedGridProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
};

describe('AppLayout', () => {
  beforeEach(() => { vi.stubGlobal('fetch', createAnalysisFetch()); });
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('renders all nav links', () => {
    renderLayout();

    expect(screen.getByRole('link', { name: 'Évaluation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Discovery' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mes grilles' })).toHaveAttribute('href', '/mes-grilles');
    const links = screen.getByTestId('nav-links').querySelectorAll('a');
    expect(Array.from(links, (link) => link.textContent)).toEqual([
      'Évaluation', 'Géométrie', 'Laboratoire', 'Discovery', 'Mes grilles', 'Tirages',
    ]);
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/login');
  });

  it('toggles the mobile menu open and closed', async () => {
    const user = userEvent.setup();
    renderLayout();

    const toggle = screen.getByTestId('nav-toggle-button');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the mobile menu after clicking a nav link', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByTestId('nav-toggle-button'));
    expect(screen.getByTestId('nav-toggle-button')).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('link', { name: 'Tirages' }));
    expect(screen.getByTestId('nav-toggle-button')).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the mobile menu when clicking outside of it', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByTestId('nav-toggle-button'));
    expect(screen.getByTestId('nav-toggle-button')).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByTestId('app-content'));
    expect(screen.getByTestId('nav-toggle-button')).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders the global grid form on analysis pages', () => {
    renderLayout();

    expect(screen.getByTestId('global-grid-form-wrapper')).toBeInTheDocument();
    expect(screen.getByTestId('global-grid-submit')).toBeInTheDocument();
  });

  it.each(['/login', '/account', '/mes-grilles', '/laboratory'])('hides the grid form on %s', (path) => {
    renderLayout(path);
    expect(screen.queryByTestId('global-grid-form-wrapper')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'EUROMILLIONS Lab' })).toHaveAttribute('href', '/');
  });

  it('submitting the global grid form persists it, so it is restored on the next mount', async () => {
    const user = userEvent.setup();
    renderLayout();

    const numbers = [3, 7, 19, 31, 42];
    const stars = [2, 9];
    for (const [index, value] of numbers.entries()) {
      await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    }
    for (const [index, value] of stars.entries()) {
      await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    }
    await user.click(screen.getByTestId('global-grid-submit'));

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual({ numbers, stars });

    renderLayout();
    expect(screen.getAllByTestId('number-input-0')[1]).toHaveValue('3');
  });
});
