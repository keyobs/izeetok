import type { Draw } from './Draw.ts';
import { parseGrid } from '../grid/Grid.ts';
import { gridKey } from '../grid/gridKey.ts';
import { buildGeometryDescriptor } from '../geometry/GeometryDescriptor.ts';
import type { GeometryDescriptor } from '../geometry/GeometryDescriptor.ts';
import type { GeometryCandidate } from '../geometry/nearestNeighbors.ts';
import { TEMPORAL_WINDOWS, filterByWindow, latestDrawDate } from '../scoring/TemporalWindow.ts';

export interface PreparedHistory {
  draws: Draw[];
  entries: GeometryCandidate<Draw>[];
  latestFirst: GeometryCandidate<Draw>[];
  sums: number[];
  ranges: number[];
  windows: { label: string; entries: GeometryCandidate<Draw>[] }[];
  earliestDrawDate: string | null;
}

// Prepare only the supplied history, including when it is a backtest window.
export const prepareHistory = (draws: Draw[], descriptors?: ReadonlyMap<string, GeometryDescriptor>): PreparedHistory => {
  const entries = draws.map((draw) => {
    const grid = parseGrid(draw);
    return { item: draw, descriptor: descriptors?.get(gridKey(grid)!) ?? buildGeometryDescriptor(grid) };
  });
  const referenceDate = latestDrawDate(draws);
  const windows = TEMPORAL_WINDOWS.map((window) => {
    const included = new Set(filterByWindow(draws, window, referenceDate));
    return { label: `window_${window}`, entries: entries.filter(({ item }) => included.has(item)) };
  });
  return {
    draws,
    entries,
    latestFirst: [...entries].sort((a, b) => b.item.date.localeCompare(a.item.date)),
    sums: entries.map(({ descriptor }) => descriptor.sum),
    ranges: entries.map(({ descriptor }) => descriptor.range),
    windows,
    earliestDrawDate: draws.length === 0 ? null : draws.reduce(
      (earliest, draw) => draw.date < earliest ? draw.date : earliest, draws[0].date,
    ),
  };
};
