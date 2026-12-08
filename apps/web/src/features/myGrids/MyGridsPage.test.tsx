import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthContextValue } from '../auth/AuthContext.ts';
import type { SavedGrid } from '../../data/savedGridsApi.ts';
import { AuthContext } from '../auth/AuthContext.ts';
import { accountFixture, anonymousAuth } from '../../testing/authFixtures.ts';
import { createAnalysisFetch } from '../../testing/analysisApiFixture.ts';
import MyGridsPage from './MyGridsPage.tsx';

const grid: SavedGrid = {
  id: '44444444-4444-4444-8444-444444444444', name: 'Grille du vendredi', numbers: [3, 17, 28, 34, 46], stars: [2, 9],
  isFavorite: false, isPlayed: false, createdAt: '2026-12-04T10:00:00.000Z', updatedAt: '2026-12-04T10:00:00.000Z',
};
const authenticated = (apiFetch: AuthContextValue['apiFetch']): AuthContextValue => ({
  ...anonymousAuth, status: 'authenticated', isAuthenticated: true, user: accountFixture,
  apiFetch: (path, options) => path === '/users/me/grids/lookup' ? Promise.resolve(Response.json({ item: null })) : apiFetch(path, options),
});
const renderPage = (auth: AuthContextValue = anonymousAuth) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const tree = (value: AuthContextValue) => <QueryClientProvider client={client}><AuthContext.Provider value={value}>
    <MemoryRouter initialEntries={['/mes-grilles']}><Routes>
      <Route path="/mes-grilles" element={<MyGridsPage />} />
      <Route path="/login" element={<h1>Connexion</h1>} />
    </Routes></MemoryRouter>
  </AuthContext.Provider></QueryClientProvider>;
  const result = render(tree(auth));
  return { ...result, rerenderAuth: (value: AuthContextValue) => result.rerender(tree(value)) };
};

describe('MyGridsPage', () => {
  beforeEach(() => { vi.stubGlobal('fetch', createAnalysisFetch([])); });
  afterEach(() => { vi.unstubAllGlobals(); });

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
  it('shows an empty personal collection', async () => {
    renderPage(authenticated(async () => Response.json({ items: [], hasMore: false })));
    expect(screen.getByRole('heading', { name: 'Mes grilles' })).toBeInTheDocument();
    expect(await screen.findByTestId('saved-grids-empty')).toBeInTheDocument();
  });
  it('creates a grid using GridForm, prevents duplicate submission and resets after success', async () => {
    const user = userEvent.setup(); const posts: unknown[] = [];
    let items: SavedGrid[] = [];
    let complete: (response: Response) => void = () => {};
    const pending = new Promise<Response>((resolve) => { complete = resolve; });
    renderPage(authenticated(async (_path, init) => {
      if (init?.method !== 'POST') return Response.json({ items, hasMore: false });
      posts.push(JSON.parse(String(init.body)));
      return pending;
    }));
    await screen.findByTestId('saved-grids-empty');
    for (const [index, value] of grid.numbers.entries()) await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    for (const [index, value] of grid.stars.entries()) await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    await user.click(screen.getByTestId('saved-grid-create'));
    expect(screen.getByTestId('saved-grid-create')).toBeDisabled();
    expect(screen.getByTestId('number-input-0')).toBeDisabled();
    await user.click(screen.getByTestId('saved-grid-create'));
    expect(posts).toEqual([{ numbers: grid.numbers, stars: grid.stars }]);
    items = [{ ...grid, name: null }];
    complete(Response.json(items[0]));
    expect(await screen.findByTestId('saved-grid-item')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('saved-grid-create')).toBeEnabled());
    expect(screen.getByTestId('number-input-0')).toHaveValue('');
    expect(screen.getByTestId('star-input-0')).toHaveValue('');
    expect(screen.getByRole('status')).toHaveTextContent('Grille enregistrée.');
  });
  it('keeps entered numbers after a failed creation and allows retry', async () => {
    const user = userEvent.setup(); let attempts = 0;
    renderPage(authenticated(async (_path, init) => {
      if (init?.method !== 'POST') return Response.json({ items: attempts > 1 ? [grid] : [], hasMore: false });
      attempts += 1;
      return attempts === 1 ? new Response(null, { status: 500 }) : Response.json(grid);
    }));
    await screen.findByTestId('saved-grids-empty');
    await user.click(screen.getByTestId('saved-grid-create'));
    expect(screen.getByTestId('grid-input-error')).toBeInTheDocument();
    expect(attempts).toBe(0);
    for (const [index, value] of grid.numbers.entries()) await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    for (const [index, value] of grid.stars.entries()) await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    await user.click(screen.getByTestId('saved-grid-create'));
    expect(await screen.findByRole('alert')).toHaveTextContent('n’a pas pu être enregistrée');
    expect(screen.getByTestId('number-input-0')).toHaveValue('3');
    expect(screen.getByTestId('star-input-1')).toHaveValue('9');
    await user.click(screen.getByTestId('saved-grid-create'));
    expect(await screen.findByTestId('saved-grid-item')).toBeVisible();
    expect(attempts).toBe(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('retries a failed list request and loads additional saved grids', async () => {
    const fetcher = vi.fn<AuthContextValue['apiFetch']>();
    fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetcher.mockResolvedValueOnce(Response.json({ items: [grid], hasMore: true }));
    fetcher.mockResolvedValueOnce(Response.json({ items: [{ ...grid, id: '55555555-5555-4555-8555-555555555555' }], hasMore: false }));
    renderPage(authenticated(fetcher));
    await userEvent.setup().click(await screen.findByTestId('saved-grids-retry'));
    await userEvent.setup().click(await screen.findByTestId('saved-grids-more'));
    await waitFor(() => expect(screen.getAllByTestId('saved-grid-item')).toHaveLength(2));
    expect(fetcher.mock.calls[2][0]).toBe('/users/me/grids?limit=20&offset=1');
    expect(screen.getByTestId('saved-grids-count')).toHaveTextContent('2 grilles enregistrées');
  });
  it('edits a saved grid within its card, validates numbers and persists both statuses', async () => {
    const user = userEvent.setup(); const patches: unknown[] = [];
    let persisted = grid;
    const fetcher: AuthContextValue['apiFetch'] = async (_path, init) => {
      if (init?.method !== 'PATCH') return Response.json({ items: [persisted], hasMore: false });
      const body: unknown = JSON.parse(String(init.body)); patches.push(body);
      persisted = { ...grid, name: 'Ma grille', numbers: [3, 17, 28, 34, 50], stars: [2, 9], isFavorite: true, isPlayed: true };
      return Response.json(persisted);
    };
    renderPage(authenticated(fetcher));
    const item = within(await screen.findByTestId('saved-grid-item'));
    expect(item.getByTestId('saved-grid-name')).toHaveAttribute('readonly');
    expect(item.queryByTestId('saved-grid-save')).not.toBeInTheDocument();
    await user.click(item.getByTestId('saved-grid-edit'));
    await user.clear(item.getByTestId('saved-grid-name')); await user.type(item.getByTestId('saved-grid-name'), 'Ma grille');
    await user.clear(item.getByTestId('saved-number-4')); await user.type(item.getByTestId('saved-number-4'), '3');
    await user.click(item.getByTestId('saved-grid-save'));
    expect(item.getByRole('alert')).toHaveTextContent('distincts'); expect(patches).toHaveLength(0);
    await user.clear(item.getByTestId('saved-number-4')); await user.type(item.getByTestId('saved-number-4'), '50');
    await user.click(item.getByTestId('saved-grid-favorite')); await user.click(item.getByTestId('saved-grid-played'));
    await user.click(item.getByTestId('saved-grid-save'));
    await waitFor(() => expect(item.getByTestId('saved-grid-name')).toHaveAttribute('readonly'));
    expect(patches).toEqual([{ name: 'Ma grille', numbers: [3, 17, 28, 34, 50], stars: [2, 9], isFavorite: true, isPlayed: true }]);
    expect(item.getByTestId('saved-grid-favorite-badge')).toBeInTheDocument();
    expect(item.getByTestId('saved-grid-played-badge')).toBeInTheDocument();
    await user.click(item.getByTestId('saved-grid-collapse'));
    expect(item.getByText('À venir')).toBeVisible();
  });
  it('preserves a failed draft and lets the user cancel without changing the saved grid', async () => {
    const user = userEvent.setup();
    renderPage(authenticated(async (_path, init) => init?.method === 'PATCH' ? new Response(null, { status: 500 }) : Response.json({ items: [grid], hasMore: false })));
    const item = within(await screen.findByTestId('saved-grid-item'));
    await user.click(item.getByTestId('saved-grid-edit'));
    await user.clear(item.getByTestId('saved-grid-name')); await user.type(item.getByTestId('saved-grid-name'), 'Brouillon');
    await user.click(item.getByTestId('saved-grid-save'));
    expect(await item.findByRole('alert')).toHaveTextContent('n’ont pas pu');
    expect(item.getByTestId('saved-grid-name')).toHaveValue('Brouillon');
    await user.click(item.getByTestId('saved-grid-cancel'));
    expect(item.getByTestId('saved-grid-name')).toHaveValue(grid.name);
    expect(item.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('does not expose the previous account collection or draft after an account switch', async () => {
    const user = userEvent.setup();
    const view = renderPage(authenticated(async () => Response.json({ items: [grid], hasMore: false })));
    await user.click(await screen.findByTestId('saved-grid-edit'));
    await user.clear(screen.getByTestId('saved-grid-name')); await user.type(screen.getByTestId('saved-grid-name'), 'Privé');
    view.rerenderAuth({ ...authenticated(async () => Response.json({ items: [], hasMore: false })), user: { ...accountFixture, id: 'another-account' } });
    expect(screen.queryByDisplayValue('Privé')).not.toBeInTheDocument();
    expect(await screen.findByTestId('saved-grids-empty')).toBeVisible();
    expect(screen.queryByTestId('saved-grid-item')).not.toBeInTheDocument();
  });
  it('toggles crowns immediately, filters on the server, and keeps the filter available with no results', async () => {
    const user = userEvent.setup();
    const other = { ...grid, id: '55555555-5555-4555-8555-555555555555', name: 'Autre grille', isFavorite: true };
    let items = [grid, other];
    const patches: unknown[] = []; const paths: string[] = [];
    renderPage(authenticated(async (path, init) => {
      paths.push(path);
      if (init?.method === 'PATCH') {
        const body: unknown = JSON.parse(String(init.body)); patches.push(body);
        const saved = items.find((item) => path.endsWith(item.id))!;
        const updated = { ...saved, isFavorite: !saved.isFavorite, updatedAt: '2026-12-06T10:00:00.000Z' };
        items = [updated, ...items.filter((item) => item.id !== saved.id)];
        return Response.json(updated);
      }
      return Response.json({ items: path.includes('isFavorite=true') ? items.filter((item) => item.isFavorite) : items, hasMore: false });
    }));
    await screen.findAllByTestId('saved-grid-item');
    const crowns = screen.getAllByTestId('saved-grid-favorite-toggle');
    expect(crowns[0]).toHaveAttribute('aria-pressed', 'false');
    await user.click(crowns[0]);
    await waitFor(() => expect(crowns[0]).toHaveAttribute('aria-pressed', 'true'));
    expect(patches).toEqual([{ isFavorite: true }]);
    const filter = screen.getByTestId('saved-grids-favorites-filter');
    await user.click(filter);
    expect(filter).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(paths.some((path) => path.endsWith('&isFavorite=true'))).toBe(true));
    await user.click(screen.getAllByTestId('saved-grid-favorite-toggle')[0]);
    await waitFor(() => expect(screen.getAllByTestId('saved-grid-item')).toHaveLength(1));
    await user.click(screen.getByTestId('saved-grid-favorite-toggle'));
    expect(await screen.findByTestId('saved-grids-empty')).toHaveTextContent('Aucune grille favorite');
    expect(filter).toBeEnabled();
    await user.click(filter);
    await waitFor(() => expect(screen.getAllByTestId('saved-grid-item')).toHaveLength(2));
  });
  it('preserves a crown after a failed favorite update and displays the quota message on creation', async () => {
    const user = userEvent.setup();
    renderPage(authenticated(async (_path, init) => {
      if (init?.method === 'PATCH') return new Response(null, { status: 500 });
      if (init?.method === 'POST') return Response.json({ code: 'GRID_LIMIT_REACHED', limit: 50 }, { status: 409 });
      return Response.json({ items: [grid], hasMore: false });
    }));
    const crown = await screen.findByTestId('saved-grid-favorite-toggle');
    await user.click(crown);
    expect(await screen.findByRole('alert')).toHaveTextContent('n’ont pas pu');
    expect(crown).toHaveAttribute('aria-pressed', 'false');
    for (const [index, value] of grid.numbers.entries()) await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    for (const [index, value] of grid.stars.entries()) await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    await user.click(screen.getByTestId('saved-grid-create'));
    await waitFor(() => expect(screen.getAllByRole('alert').some((item) => item.textContent?.includes('50 grilles'))).toBe(true));
    expect(screen.getByTestId('number-input-0')).toHaveValue('3');
  });

});
