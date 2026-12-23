import { createAnalysisFetch } from '../../testing/analysisApiFixture.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { renderWithProviders } from '../../testing/renderWithProviders.tsx';
import DrawsPage from './DrawsPage.tsx';

const STORAGE_KEY = 'izeetok:evaluated-grid';
const draw = (id: string, date: string): Draw => ({ id, date, numbers: [3, 7, 19, 31, 42], stars: [2, 9], source: 'manual' });
// Two draws in the last year, one older.
const SPREAD_DRAWS = [draw('c', '2026-12-08'), draw('b', '2026-06-02'), draw('a', '2022-12-09')];

describe('DrawsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('lists the draws of the chosen period, the last year by default', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch(SPREAD_DRAWS));
    const user = userEvent.setup();

    renderWithProviders(<DrawsPage />);

    expect(screen.getByRole('heading', { name: 'Tirages' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('window-toggle-1')).toHaveAttribute('aria-checked', 'true'));
    await waitFor(() => expect(screen.getAllByTestId('draw-row')).toHaveLength(2));
    expect(screen.getByTestId('draws-count')).toHaveTextContent('2 tirages');

    await user.click(screen.getByTestId('window-toggle-all'));

    expect(screen.getAllByTestId('draw-row')).toHaveLength(3);
    expect(screen.getByTestId('draws-count')).toHaveTextContent('3 tirages');
  });

  it('disables the highlight toggle when no grid has been evaluated yet', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<DrawsPage />);

    await waitFor(() => expect(screen.getByTestId('highlight-toggle')).toBeDisabled());
  });

  it('lets the user toggle highlighting once a grid has been evaluated', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));
    const user = userEvent.setup();

    renderWithProviders(<DrawsPage />);

    const toggle = await screen.findByTestId('highlight-toggle');
    expect(toggle).toBeEnabled();
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});
