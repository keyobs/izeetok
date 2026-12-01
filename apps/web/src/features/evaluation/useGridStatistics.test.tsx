import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Grid } from '../../analysis/grid/Grid.ts';
import * as scoring from '../../analysis/scoring/evaluateGrid.ts';
import { REAL_CSV_TEXT } from '../../testing/testCsvFixture.ts';
import { createDrawDataset } from '../../data/createDrawDataset.ts';
import { parseFdjCsv } from '../../data/parseFdjCsv.ts';
import { gridStatisticsOptions } from './gridQueries.ts';
import { useGridStatistics } from './useGridStatistics.ts';

const grid: Grid = { numbers: [3, 7, 19, 31, 42], stars: [2, 9] };

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('shared grid statistics', () => {
  it('shares one calculation between consumers, reordered grids and remounts', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(REAL_CSV_TEXT)));
    const evaluate = vi.spyOn(scoring, 'evaluatePreparedGrid');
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
    expect(evaluate).toHaveBeenCalledTimes(1);
    second.unmount();
    client.clear();
  });

  it('recomputes after an old draw is corrected, or the cache is cleared', async () => {
    const evaluate = vi.spyOn(scoring, 'evaluatePreparedGrid');
    const client = new QueryClient();
    const draws = parseFdjCsv(REAL_CSV_TEXT);
    const original = await createDrawDataset(draws);
    const changed = structuredClone(draws);
    changed[0].stars = [1, 12];
    const corrected = await createDrawDataset(changed);
    await client.fetchQuery(gridStatisticsOptions(grid, original.revision, original.prepared));
    await client.fetchQuery(gridStatisticsOptions(grid, corrected.revision, corrected.prepared));
    expect(evaluate).toHaveBeenCalledTimes(2);
    client.clear();
    await client.fetchQuery(gridStatisticsOptions(grid, corrected.revision, corrected.prepared));
    expect(evaluate).toHaveBeenCalledTimes(3);
    client.clear();
  });
});
