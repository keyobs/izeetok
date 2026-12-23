import { createAnalysisFetch } from '../../testing/analysisApiFixture.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import EvaluatedGridProvider from '../../providers/EvaluatedGridProvider.tsx';
import { useDrawsPage } from './useDrawsPage.ts';

const STORAGE_KEY = 'izeetok:evaluated-grid';
const draw = (id: string, date: string): Draw => ({ id, date, numbers: [3, 7, 19, 31, 42], stars: [2, 9], source: 'manual' });
// Two draws in the last year, one older.
const SPREAD_DRAWS = [draw('c', '2026-12-08'), draw('b', '2026-06-02'), draw('a', '2022-12-09')];

const wrapper = ({ children }: { children: ReactNode }) => {
  const queryClient = new QueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <EvaluatedGridProvider>{children}</EvaluatedGridProvider>
    </QueryClientProvider>
  );
};

describe('useDrawsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows the last year by default, the whole history on demand', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch(SPREAD_DRAWS));

    const { result } = renderHook(() => useDrawsPage(), { wrapper });

    await waitFor(() => expect(result.current.hasData).toBe(true));
    expect(result.current.selectedWindow).toBe(1);
    const lastYear = result.current.rows;
    expect(lastYear.map((row) => row.draw.id)).toEqual(['c', 'b']);

    act(() => {
      result.current.onSelectWindow('all');
    });

    expect(result.current.rows.map((row) => row.draw.id)).toEqual(['c', 'b', 'a']);
    // Built on the whole history either way: the same distances.
    expect(result.current.rows.slice(0, 2)).toEqual(lastYear);
  });

  it('disables highlighting when no grid has been evaluated yet', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    const { result } = renderHook(() => useDrawsPage(), { wrapper });

    await waitFor(() => expect(result.current.hasData).toBe(true));
    expect(result.current.isHighlightAvailable).toBe(false);
    expect(result.current.highlightGrid).toBeNull();
  });

  it('toggles highlighting the evaluated grid on and off', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }));

    const { result } = renderHook(() => useDrawsPage(), { wrapper });

    await waitFor(() => expect(result.current.hasData).toBe(true));
    expect(result.current.isHighlightAvailable).toBe(true);
    expect(result.current.highlightGrid).toBeNull();

    act(() => {
      result.current.onToggleHighlight();
    });
    expect(result.current.highlightGrid).toEqual({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });

    act(() => {
      result.current.onToggleHighlight();
    });
    expect(result.current.highlightGrid).toBeNull();
  });
});
