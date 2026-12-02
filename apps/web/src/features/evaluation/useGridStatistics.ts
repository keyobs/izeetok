import { useQuery } from '@tanstack/react-query';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { useDraws } from '../../hooks/useDraws.ts';
import { gridStatisticsOptions } from './gridQueries.ts';

export const useGridStatistics = (grid: Grid | null) => {
  const { draws: history, preparedHistory, historyRevision, isLoading, isError, refetch } = useDraws();
  const statistics = useQuery(gridStatisticsOptions(history.length > 0 ? grid : null, historyRevision));
  const needsStatistics = grid !== null && history.length > 0;

  return {
    scores: statistics.data?.scores ?? null,
    variations: statistics.data?.variations ?? [],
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
