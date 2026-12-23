import { createAnalysisFetch } from '../../../testing/analysisApiFixture.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { renderWithProviders } from '../../../testing/renderWithProviders.tsx';
import GeometryPage from '../GeometryPage.tsx';

const STORAGE_KEY = 'izeetok:evaluated-grid';

describe('GeometryPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('renders without crashing and shows the gap map and nearest neighbors once loaded', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<GeometryPage />);

    expect(screen.getByRole('heading', { name: 'Géométrie', level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByTestId('neighbor-row')).toHaveLength(6));
    expect(screen.getByTestId('gap-map')).toBeInTheDocument();
  });

  it('defaults to the latest draw and disables the "evaluated" source when none was saved', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<GeometryPage />);

    await waitFor(() => expect(screen.getByTestId('grid-situation')).toBeInTheDocument());
    expect(screen.getByTestId('reference-source-latest')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('reference-source-evaluated')).toBeDisabled();
  });

  it('uses the grid evaluated on /evaluation as the reference when one was saved', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));

    renderWithProviders(<GeometryPage />);

    await waitFor(() =>
      expect(screen.getByTestId('reference-source-evaluated')).toHaveAttribute('aria-checked', 'true'),
    );
    const banner = await screen.findByTestId('grid-situation');
    for (const value of [3, 7, 19, 31, 42, 2, 9]) {
      expect(banner).toHaveTextContent(String(value));
    }
  });

  it('lets the user type a grid directly on the page to analyze it', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const user = userEvent.setup();

    renderWithProviders(<GeometryPage />);
    await waitFor(() => expect(screen.getByTestId('grid-situation')).toBeInTheDocument());

    await user.click(screen.getByTestId('reference-source-custom'));
    expect(screen.getByTestId('custom-grid-empty')).toBeInTheDocument();

    const numbers = [4, 8, 15, 23, 44];
    const stars = [1, 5];
    for (const [index, value] of numbers.entries()) {
      await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    }
    for (const [index, value] of stars.entries()) {
      await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    }
    const isMarked = () => screen.getByTestId('number-input-0').className.includes('inputModified');
    expect(isMarked()).toBe(true);
    await user.click(screen.getByTestId('custom-grid-submit'));
    expect(isMarked()).toBe(true);

    const banner = await screen.findByTestId('grid-situation');
    for (const value of [...numbers, ...stars]) {
      expect(banner).toHaveTextContent(String(value));
    }
  });

  it('narrows the draws, charts and grid situation to the chosen period', async () => {
    const latest = { id: 'b', date: '2026-12-08', numbers: [3, 7, 19, 31, 42], stars: [2, 9], source: 'manual' } satisfies Draw;
    const old = { ...latest, id: 'a', date: '2022-12-09', numbers: [3, 8, 20, 32, 43] } satisfies Draw;
    vi.stubGlobal('fetch', createAnalysisFetch([latest, old]));
    const user = userEvent.setup();

    renderWithProviders(<GeometryPage />);

    // One year by default: the 2022 draw is left out.
    await waitFor(() => expect(screen.getByTestId('geometry-period')).toHaveTextContent('1 tirage · 08/12/2026 → 08/12/2026'));
    expect(screen.getByTestId('window-toggle-1')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('situation-number-7')).toHaveTextContent('100,0 %1 tirage');
    expect(screen.queryAllByTestId('neighbor-row')).toHaveLength(0);

    await user.click(screen.getByTestId('window-toggle-all'));

    expect(screen.getByTestId('geometry-period')).toHaveTextContent('2 tirages · 09/12/2022 → 08/12/2026');
    expect(screen.getByTestId('situation-number-7')).toHaveTextContent('50,0 %1 tiragedern. 08/12/2026');
  });

  it('opens a chart in a dialog and closes it', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const user = userEvent.setup();

    renderWithProviders(<GeometryPage />);

    await user.click(await screen.findByTestId('decade-histogram-expand'));
    expect(screen.getByRole('dialog', { name: 'Dizaines' })).toBeInTheDocument();

    await user.click(screen.getByTestId('decade-histogram-close'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
