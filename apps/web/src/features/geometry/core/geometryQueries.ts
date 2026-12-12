import { queryOptions } from '@tanstack/react-query';
import type { PreparedHistory } from '@izeetok/analysis/draw/prepareHistory';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { EVALUATION_VERSION, FEATURE_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { gridStatisticsOptions } from '../../evaluation/gridQueries.ts';

export const DECADE_LABELS = ['1-10', '11-20', '21-30', '31-40', '41-50'];

export const geometryHistoryOptions = (revision: string | null, history: PreparedHistory | null) => queryOptions({
  queryKey: ['analysis', 'geometry-history', FEATURE_VERSION, revision],
  queryFn: () => {
    if (!history) throw new Error('History is required');
    return {
      sumAmplitudeData: history.latestFirst.map(({ descriptor }) => ({ sum: descriptor.sum, range: descriptor.range, grid: descriptor.grid })),
      sumStdDevData: history.latestFirst.map(({ descriptor }) => ({ sum: descriptor.sum, stdDev: descriptor.features.values.stdDev, grid: descriptor.grid })),
      decadeCounts: DECADE_LABELS.map((_, index) => history.entries.reduce(
        (total, { descriptor }) => total + descriptor.decadeBuckets[index], 0,
      )),
    };
  },
  enabled: history !== null,
  staleTime: Infinity,
  gcTime: 30 * 60 * 1000,
  retry: false,
  networkMode: 'always',
});

export const geometryReferenceOptions = (
  grid: Grid | null, revision: string | null, history: PreparedHistory | null, excludedDrawId: string | null,
) => queryOptions({
  queryKey: ['analysis', 'geometry-reference', EVALUATION_VERSION, revision, gridKey(grid), excludedDrawId],
  queryFn: async ({ client }) => {
    if (!grid || !history || !revision) throw new Error('Grid and history are required');
    const evaluation = await client.fetchQuery(gridStatisticsOptions(grid, revision));
    const descriptor = evaluation.descriptor;
    const neighbors = evaluation.neighbors.filter(({ item }) => item.id !== excludedDrawId).slice(0, 10);
    return {
      referenceSumAmplitude: [{ sum: descriptor.sum, range: descriptor.range, grid: descriptor.grid }],
      referenceSumStdDev: [{ sum: descriptor.sum, stdDev: descriptor.features.values.stdDev, grid: descriptor.grid }],
      referenceDecades: descriptor.decadeBuckets,
      neighbors,
      maxNeighborDistance: Math.max(0, ...neighbors.map((neighbor) => neighbor.distance)),
      referenceVariation: evaluation.variations[0] ?? null,
    };
  },
  enabled: grid !== null && history !== null && history.draws.length > 0,
  staleTime: Infinity,
  gcTime: 10 * 60 * 1000,
  retry: false,
  networkMode: 'always',
});
