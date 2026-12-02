import { queryOptions } from '@tanstack/react-query';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { EVALUATION_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { HistoryChangedError, loadGridEvaluation } from '../../data/analysisApi.ts';

export const gridStatisticsOptions = (grid: Grid | null, revision: string | null) => queryOptions({
  queryKey: ['analysis', 'api-grid-evaluation', EVALUATION_VERSION, revision, gridKey(grid)],
  queryFn: async ({ signal, client }) => {
    if (!grid || !revision) throw new Error('Grid and official history are required');
    try { return await loadGridEvaluation(grid, revision, signal); }
    catch (error: unknown) {
      if (error instanceof HistoryChangedError) void client.invalidateQueries({ queryKey: ['draws', 'all'] });
      throw error;
    }
  },
  enabled: grid !== null && revision !== null,
  staleTime: Infinity,
  gcTime: 10 * 60 * 1000,
  retry: false,
});
