import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { GridVariation } from '@izeetok/analysis/generateVariations';
import { useEvaluatedGrid } from '../../providers/EvaluatedGridContext.tsx';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { EvaluationScores, ReadingMatrixLabel } from '@izeetok/analysis/scoring/evaluateGrid';
import { useGridStatistics } from './useGridStatistics.ts';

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
    scores, exactMatch, earliestDrawDate, variations,
    isHistoryLoading, isDrawsError, onRetryDraws, reading, numbersOnlyMatches,
  } = useGridStatistics(grid);

  return {
    grid,
    isHistoryLoading,
    isDrawsError,
    onRetryDraws,
    scores,
    reading,
    exactMatch,
    numbersOnlyMatches,
    earliestDrawDate,
    variations,
  };
};
