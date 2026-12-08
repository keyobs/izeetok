import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { AuthContextValue } from '../auth/AuthContext.ts';
import { AuthContext } from '../auth/AuthContext.ts';
import { accountFixture, anonymousAuth } from '../../testing/authFixtures.ts';
import GridForm from '../../components/summaryGrid/form/GridForm.tsx';
import GridCollectionToggle from './GridCollectionToggle.tsx';

const grid: Grid = { numbers: [3, 17, 28, 34, 46], stars: [2, 9] };
const saved = { ...grid, id: '44444444-4444-4444-8444-444444444444', name: null, isFavorite: false, isPlayed: false, createdAt: '2026-12-04T10:00:00.000Z', updatedAt: '2026-12-04T10:00:00.000Z' };
const renderToggle = (apiFetch: AuthContextValue['apiFetch'], input: Grid | null = grid, anonymous = false) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const auth = { ...anonymousAuth, user: anonymous ? null : accountFixture, isAuthenticated: !anonymous, apiFetch };
  const tree = (value: Grid | null) => <QueryClientProvider client={client}><AuthContext.Provider value={auth}><GridCollectionToggle grid={value} /></AuthContext.Provider></QueryClientProvider>;
  const view = render(tree(input));
  return { ...view, changeGrid: (value: Grid | null) => view.rerender(tree(value)) };
};

describe('GridCollectionToggle', () => {
  it('is disabled without a session or valid grid and makes no lookup request', () => {
    const apiFetch = vi.fn<AuthContextValue['apiFetch']>();
    const view = renderToggle(apiFetch, grid, true);
    expect(screen.getByTestId('grid-collection-toggle')).toBeDisabled();
    expect(screen.getByTestId('grid-collection-toggle')).toHaveAccessibleName('Connectez-vous pour enregistrer cette grille');
    view.unmount();
    renderToggle(apiFetch, null);
    expect(screen.getByTestId('grid-collection-toggle')).toBeDisabled();
    expect(apiFetch).not.toHaveBeenCalled();
  });
  it('adds and removes the current grid and uses no JSON content type for deletion', async () => {
    const user = userEvent.setup(); const calls: { path: string; method?: string; body?: BodyInit | null; headers?: HeadersInit }[] = [];
    let exists = false;
    renderToggle(async (path, init) => {
      calls.push({ path, method: init?.method, body: init?.body, headers: init?.headers });
      if (path.endsWith('/lookup')) return Response.json({ item: exists ? saved : null });
      if (init?.method === 'DELETE') { exists = false; return new Response(null, { status: 204 }); }
      exists = true; return Response.json(saved, { status: 201 });
    });
    const button = screen.getByTestId('grid-collection-toggle');
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
    expect(calls.find((call) => call.path === '/users/me/grids')?.body).toBe(JSON.stringify(grid));
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'));
    expect(calls.find((call) => call.method === 'DELETE')).toEqual({ path: `/users/me/grids/${saved.id}`, method: 'DELETE', body: undefined, headers: undefined });
  });
  it('keeps canonical membership for reordered values and rechecks when stars change', async () => {
    const fetcher = vi.fn<AuthContextValue['apiFetch']>().mockResolvedValueOnce(Response.json({ item: saved })).mockResolvedValueOnce(Response.json({ item: null }));
    const view = renderToggle(fetcher);
    await waitFor(() => expect(screen.getByTestId('grid-collection-toggle')).toHaveAttribute('aria-pressed', 'true'));
    view.changeGrid({ numbers: [46, 34, 28, 17, 3], stars: [9, 2] });
    expect(screen.getByTestId('grid-collection-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(fetcher).toHaveBeenCalledTimes(1);
    view.changeGrid({ ...grid, stars: [1, 12] });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByTestId('grid-collection-toggle')).toHaveAttribute('aria-pressed', 'false'));
  });
  it('retries failed lookup without creating a duplicate and retains membership on failed removal', async () => {
    const user = userEvent.setup();
    const fetcher = vi.fn<AuthContextValue['apiFetch']>()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(Response.json({ item: saved }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    renderToggle(fetcher);
    await screen.findByRole('alert');
    await user.click(screen.getByTestId('grid-collection-toggle'));
    await waitFor(() => expect(screen.getByTestId('grid-collection-toggle')).toHaveAttribute('aria-pressed', 'true'));
    expect(fetcher.mock.calls.every(([path]) => path.endsWith('/lookup'))).toBe(true);
    await user.click(screen.getByTestId('grid-collection-toggle'));
    expect(await screen.findByRole('alert')).toHaveTextContent('n’a pas pu être retirée');
    expect(screen.getByTestId('grid-collection-toggle')).toHaveAttribute('aria-pressed', 'true');
  });
  it('does not submit GridForm when Enter activates the clover', async () => {
    const user = userEvent.setup(); const onSubmit = vi.fn();
    let exists = false;
    const apiFetch: AuthContextValue['apiFetch'] = async (path) => {
      if (path.endsWith('/lookup')) return Response.json({ item: exists ? saved : null });
      exists = true; return Response.json(saved, { status: 201 });
    };
    render(<QueryClientProvider client={new QueryClient()}><AuthContext.Provider value={{ ...anonymousAuth, user: accountFixture, isAuthenticated: true, apiFetch }}>
      <GridForm onSubmit={onSubmit} initialGrid={grid} submitLabel="Évaluer" renderStarsAction={(value) => <GridCollectionToggle grid={value} />} />
    </AuthContext.Provider></QueryClientProvider>);
    const button = screen.getByTestId('grid-collection-toggle');
    await waitFor(() => expect(button).toBeEnabled());
    button.focus(); await user.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
