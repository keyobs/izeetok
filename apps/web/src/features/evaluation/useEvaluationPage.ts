import { useQuery } from '@tanstack/react-query';
import type { Draw } from '../../analysis/draw/Draw.ts';
import type { GridVariation } from '../../analysis/generateVariations.ts';
import { useEvaluatedGrid } from '../../providers/EvaluatedGridContext.tsx';
import type { Grid } from '../../analysis/grid/Grid.ts';
import type { EvaluationScores, ReadingMatrixLabel } from '../../analysis/scoring/evaluateGrid.ts';
import { useGridStatistics } from './useGridStatistics.ts';
import { gridVariationsOptions } from './gridQueries.ts';

export interface EvaluationVariation extends GridVariation {
  scores: EvaluationScores;
}

export interface EvaluationPageViewModel {
  grid: Grid | null;
  isHistoryLoading: boolean;
  isDrawsError: boolean;
  onRetryDraws: () => void;
  scores: EvaluationScores | null;
  reading: ReadingMatrixLabel | null;
  exactMatch: Draw | null;
  numbersOnlyMatches: Draw[];
  earliestDrawDate: string | null;
  variations: EvaluationVariation[];
}

export const useEvaluationPage = (): EvaluationPageViewModel => {
  const { evaluatedGrid: grid } = useEvaluatedGrid();

  const {
    history, preparedHistory, historyRevision, scores, exactMatch, earliestDrawDate,
    isHistoryLoading, isDrawsError, onRetryDraws, reading, numbersOnlyMatches,
  } = useGridStatistics(grid);
  const variations = useQuery(gridVariationsOptions(grid, historyRevision, preparedHistory));
  const needsVariations = grid !== null && history.length > 0;

  return {
    grid,
    isHistoryLoading: isHistoryLoading || (needsVariations && variations.isPending),
    isDrawsError: isDrawsError || variations.isError,
    onRetryDraws: () => {
      onRetryDraws();
      if (variations.isError) void variations.refetch();
    },
    scores,
    reading,
    exactMatch,
    numbersOnlyMatches,
    earliestDrawDate,
    variations: variations.data ?? [],
  };
};
