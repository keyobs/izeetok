import { useQuery } from '@tanstack/react-query';
import type { Grid } from '../../analysis/grid/Grid.ts';
import { useDraws } from '../../hooks/useDraws.ts';
import { gridStatisticsOptions } from './gridQueries.ts';

export const useGridStatistics = (grid: Grid | null) => {
  const { draws: history, preparedHistory, historyRevision, isLoading, isError, refetch } = useDraws();
  const statistics = useQuery(gridStatisticsOptions(grid, historyRevision, preparedHistory));
  const needsStatistics = grid !== null && history.length > 0;

  return {
    scores: statistics.data?.scores ?? null,
    exactMatch: statistics.data?.exactMatch ?? null,
    reading: statistics.data?.reading ?? null,
    numbersOnlyMatches: statistics.data?.numbersOnlyMatches ?? [],
    earliestDrawDate: preparedHistory?.earliestDrawDate ?? null,
    history,
    preparedHistory,
    historyRevision,
    isHistoryLoading: isLoading || (needsStatistics && statistics.isPending),
    isDrawsError: isError || statistics.isError,
    onRetryDraws: () => {
      if (isError) refetch();
      else if (needsStatistics) void statistics.refetch();
    },
  };
};
