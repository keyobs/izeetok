import { queryOptions } from '@tanstack/react-query';
import type { PreparedHistory } from '../../analysis/draw/prepareHistory.ts';
import type { Grid } from '../../analysis/grid/Grid.ts';
import { parseGrid } from '../../analysis/grid/Grid.ts';
import { generateVariations } from '../../analysis/generateVariations.ts';
import { buildGeometryDescriptor } from '../../analysis/geometry/GeometryDescriptor.ts';
import { findNearestNeighbors } from '../../analysis/geometry/nearestNeighbors.ts';
import { gridKey } from '../../analysis/grid/gridKey.ts';

export const DECADE_LABELS = ['1-10', '11-20', '21-30', '31-40', '41-50'];

export const geometryHistoryOptions = (revision: string | null, history: PreparedHistory | null) => queryOptions({
  queryKey: ['analysis', 'geometry-history', 'v1', revision],
  queryFn: () => {
    if (!history) throw new Error('History is required');
    return {
      sumAmplitudeData: history.latestFirst.map(({ descriptor }) => ({ sum: descriptor.sum, range: descriptor.range })),
      sumStdDevData: history.latestFirst.map(({ descriptor }) => ({ sum: descriptor.sum, stdDev: descriptor.features.values.stdDev })),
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
  queryKey: ['analysis', 'geometry-reference', 'v1', revision, gridKey(grid), excludedDrawId],
  queryFn: () => {
    if (!grid || !history) throw new Error('Grid and history are required');
    const canonical = parseGrid(grid);
    const descriptor = buildGeometryDescriptor(canonical);
    const candidates = excludedDrawId === null ? history.latestFirst
      : history.latestFirst.filter(({ item }) => item.id !== excludedDrawId);
    const neighbors = findNearestNeighbors(descriptor, candidates, 10);
    return {
      referenceSumAmplitude: [{ sum: descriptor.sum, range: descriptor.range }],
      referenceSumStdDev: [{ sum: descriptor.sum, stdDev: descriptor.features.values.stdDev }],
      referenceDecades: descriptor.decadeBuckets,
      neighbors,
      maxNeighborDistance: Math.max(0, ...neighbors.map((neighbor) => neighbor.distance)),
      referenceVariation: generateVariations(canonical, history.draws)[0] ?? null,
    };
  },
  enabled: grid !== null && history !== null && history.draws.length > 0,
  staleTime: Infinity,
  gcTime: 10 * 60 * 1000,
  retry: false,
  networkMode: 'always',
});
