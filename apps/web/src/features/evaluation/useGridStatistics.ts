import { useMemo } from 'react';
import type { Grid } from '../../analysis/grid/Grid.ts';
import { findExactMatch } from '../../analysis/draw/findExactMatch.ts';
import { classifyReading, evaluateGrid } from '../../analysis/scoring/evaluateGrid.ts';
import { useDraws } from '../../hooks/useDraws.ts';

export const useGridStatistics = (grid: Grid | null) => {
  const { draws: history, isLoading: isHistoryLoading, isError: isDrawsError, refetch: onRetryDraws } = useDraws();
  const statistics = useMemo(() => {
    const available = grid !== null && history.length > 0;
    const scores = available ? evaluateGrid(grid, history) : null;
    return {
      scores,
      exactMatch: available ? findExactMatch(grid, history) : null,
      reading: scores ? classifyReading(scores) : null,
      earliestDrawDate: history.length === 0 ? null : history.reduce(
        (earliest, draw) => draw.date < earliest ? draw.date : earliest, history[0].date,
      ),
    };
  }, [grid, history]);

  return { ...statistics, history, isHistoryLoading, isDrawsError, onRetryDraws };
};
