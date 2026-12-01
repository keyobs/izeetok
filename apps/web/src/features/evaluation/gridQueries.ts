import { queryOptions } from '@tanstack/react-query';
import type { PreparedHistory } from '../../analysis/draw/prepareHistory.ts';
import type { Grid } from '../../analysis/grid/Grid.ts';
import { parseGrid } from '../../analysis/grid/Grid.ts';
import { gridKey } from '../../analysis/grid/gridKey.ts';
import { findExactMatch, findNumbersOnlyMatches } from '../../analysis/draw/findExactMatch.ts';
import { generateVariations } from '../../analysis/generateVariations.ts';
import { classifyReading, evaluatePreparedGrid } from '../../analysis/scoring/evaluateGrid.ts';

// Reuse results across consumers and remounts; discard inactive user grids later.
export const gridStatisticsOptions = (grid: Grid | null, revision: string | null, history: PreparedHistory | null) =>
  queryOptions({
    queryKey: ['analysis', 'grid-statistics', 'v1', revision, gridKey(grid)],
    queryFn: () => {
      if (!grid || !history) throw new Error('Grid and history are required');
      const canonical = parseGrid(grid);
      const scores = evaluatePreparedGrid(canonical, history);
      const exactMatch = findExactMatch(canonical, history.draws);
      return {
        scores,
        reading: classifyReading(scores),
        exactMatch,
        numbersOnlyMatches: exactMatch ? [] : findNumbersOnlyMatches(canonical, history.draws),
      };
    },
    enabled: grid !== null && history !== null && history.draws.length > 0,
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    retry: false,
    networkMode: 'always',
  });

export const gridVariationsOptions = (grid: Grid | null, revision: string | null, history: PreparedHistory | null) =>
  queryOptions({
    queryKey: ['analysis', 'grid-variations', 'v1', revision, gridKey(grid)],
    queryFn: () => {
      if (!grid || !history) throw new Error('Grid and history are required');
      return generateVariations(parseGrid(grid), history.draws).map((variation) => ({
        ...variation,
        scores: evaluatePreparedGrid(variation.grid, history),
      }));
    },
    enabled: grid !== null && history !== null && history.draws.length > 0,
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    retry: false,
    networkMode: 'always',
  });
