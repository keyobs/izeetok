import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { PreparedHistory } from '@izeetok/analysis/draw/prepareHistory';
import type { GeometryDescriptor } from '@izeetok/analysis/geometry/GeometryDescriptor';
import type { GeometryCandidate } from '@izeetok/analysis/geometry/nearestNeighbors';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';

export const DECADE_LABELS = ['1-10', '11-20', '21-30', '31-40', '41-50'];

export interface GeometryPoint {
  grid: Grid;
  sum: number;
  range: number;
  stdDev: number;
}

export const toGeometryPoint = (descriptor: GeometryDescriptor): GeometryPoint => ({
  grid: descriptor.grid,
  sum: descriptor.sum,
  range: descriptor.range,
  stdDev: descriptor.features.values.stdDev,
});

/** Draws of the period, latest first. */
export const entriesInWindow = (
  history: PreparedHistory | null,
  window: TemporalWindow,
): GeometryCandidate<Draw>[] => {
  if (!history) return [];
  const included = new Set(history.windows.find(({ label }) => label === `window_${window}`)?.entries);
  return history.latestFirst.filter((entry) => included.has(entry));
};

/** Average count of numbers per draw falling in each decade. */
export const averageDecades = (entries: GeometryCandidate<Draw>[]): number[] =>
  DECADE_LABELS.map((_, index) =>
    entries.length === 0
      ? 0
      : entries.reduce((total, { descriptor }) => total + descriptor.decadeBuckets[index], 0) / entries.length,
  );
