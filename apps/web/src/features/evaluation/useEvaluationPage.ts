import { useMemo } from 'react';
import type { Draw } from '../../analysis/draw/Draw.ts';
import type { GridVariation } from '../../analysis/generateVariations.ts';
import { generateVariations } from '../../analysis/generateVariations.ts';
import { useEvaluatedGrid } from '../../providers/EvaluatedGridContext.tsx';
import type { Grid } from '../../analysis/grid/Grid.ts';
import type { EvaluationScores, ReadingMatrixLabel } from '../../analysis/scoring/evaluateGrid.ts';
import { evaluateGrid } from '../../analysis/scoring/evaluateGrid.ts';
import { findNumbersOnlyMatches } from '../../analysis/draw/findExactMatch.ts';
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
    history, scores, exactMatch, earliestDrawDate,
    isHistoryLoading, isDrawsError, onRetryDraws, reading,
  } = useGridStatistics(grid);

  const variations = useMemo<EvaluationVariation[]>(
    () =>
      grid && history.length > 0
        ? generateVariations(grid, history).map((variation) => ({
            ...variation,
            scores: evaluateGrid(variation.grid, history),
          }))
        : [],
    [grid, history],
  );
  const numbersOnlyMatches = useMemo(
    () => (grid && history.length > 0 && !exactMatch ? findNumbersOnlyMatches(grid, history) : []),
    [grid, history, exactMatch],
  );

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
