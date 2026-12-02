import { createAnalysisFetch } from '../../testing/analysisApiFixture.ts';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { REAL_CSV_TEXT } from '../../testing/testCsvFixture.ts';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { gridStatisticsOptions } from './gridQueries.ts';
import { useGridStatistics } from './useGridStatistics.ts';
import { createDrawDataset } from '../../data/createDrawDataset.ts';

const grid: Grid = { numbers: [3, 7, 19, 31, 42], stars: [2, 9] };

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('shared grid statistics', () => {
  it('reloads official history and retries under the new revision after a 409', async () => {
    const original = createAnalysisFetch();
    const changed = structuredClone(original.dataset.draws);
    changed[0].stars = [1, 12];
    const corrected = createAnalysisFetch(changed);
    const fetch = vi.fn(corrected);
    vi.stubGlobal('fetch', fetch);
    const client = new QueryClient();
    client.setQueryData(['draws', 'all'], await createDrawDataset(original.dataset.draws, original.dataset.revision));
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const view = renderHook(() => useGridStatistics(grid), { wrapper });
    await waitFor(() => expect(view.result.current.scores).not.toBeNull());
    expect(view.result.current.historyRevision).toBe(corrected.dataset.revision);
    expect(view.result.current.isDrawsError).toBe(false);
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/history'))).toHaveLength(1);
    view.unmount();
    client.clear();
  });

  it('shares one calculation between consumers, reordered grids and remounts', async () => {
    const fetch = vi.fn(createAnalysisFetch());
    vi.stubGlobal('fetch', fetch);
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const reordered: Grid = { numbers: [42, 3, 19, 7, 31], stars: [9, 2] };
    const first = renderHook(() => [useGridStatistics(grid), useGridStatistics(reordered)], { wrapper });
    await waitFor(() => expect(first.result.current[0].scores).not.toBeNull());
    expect(first.result.current[0].scores).toBe(first.result.current[1].scores);
    const scores = first.result.current[0].scores;
    first.unmount();
    const second = renderHook(() => useGridStatistics(grid), { wrapper });
    expect(second.result.current.scores).toBe(scores);
    expect(second.result.current.isHistoryLoading).toBe(false);
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/evaluations'))).toHaveLength(1);
    second.unmount();
    client.clear();
  });

  it('recomputes after an old draw is corrected, or the cache is cleared', async () => {
    const client = new QueryClient();
    const original = createAnalysisFetch(parseFdjCsv(REAL_CSV_TEXT));
    const changed = structuredClone(original.dataset.draws);
    changed[0].stars = [1, 12];
    const corrected = createAnalysisFetch(changed);
    const fetch = vi.fn(original);
    vi.stubGlobal('fetch', fetch);
    await client.fetchQuery(gridStatisticsOptions(grid, original.dataset.revision));
    fetch.mockImplementation(corrected);
    await client.fetchQuery(gridStatisticsOptions(grid, corrected.dataset.revision));
    expect(fetch).toHaveBeenCalledTimes(2);
    client.clear();
    await client.fetchQuery(gridStatisticsOptions(grid, corrected.dataset.revision));
    expect(fetch).toHaveBeenCalledTimes(3);
    client.clear();
  });
});
