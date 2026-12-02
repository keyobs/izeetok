import type { Grid } from './Grid.ts';
import { parseGrid } from './Grid.ts';
import type { Draw } from '../draw/Draw.ts';
import type { PreparedHistory } from '../draw/prepareHistory.ts';
import { findExactMatch, findNumbersOnlyMatches } from '../draw/findExactMatch.ts';
import { buildGeometryDescriptor } from '../geometry/GeometryDescriptor.ts';
import type { GeometryDescriptor } from '../geometry/GeometryDescriptor.ts';
import { findNearestNeighbors } from '../geometry/nearestNeighbors.ts';
import type { NearestNeighbor } from '../geometry/nearestNeighbors.ts';
import { generateVariations } from '../generateVariations.ts';
import type { GridVariation } from '../generateVariations.ts';
import { classifyReading, evaluatePreparedGrid } from '../scoring/evaluateGrid.ts';
import type { EvaluationScores, ReadingMatrixLabel } from '../scoring/evaluateGrid.ts';

export const FEATURE_VERSION = 'features-v1';
export const EVALUATION_VERSION = `evaluation-v1:${FEATURE_VERSION}`;

export interface GridEvaluation {
  scores: EvaluationScores;
  reading: ReadingMatrixLabel;
  exactMatch: Draw | null;
  numbersOnlyMatches: Draw[];
  variations: (GridVariation & { scores: EvaluationScores })[];
  descriptor: GeometryDescriptor;
  neighbors: NearestNeighbor<Draw>[];
}

export const evaluateGridResult = (
  input: Grid, history: PreparedHistory, descriptor?: GeometryDescriptor,
): GridEvaluation => {
  const grid = parseGrid(input);
  const geometry = descriptor ?? buildGeometryDescriptor(grid);
  const scores = evaluatePreparedGrid(grid, history, geometry);
  const exactMatch = findExactMatch(grid, history.draws);
  return {
    scores,
    reading: classifyReading(scores),
    exactMatch,
    numbersOnlyMatches: exactMatch ? [] : findNumbersOnlyMatches(grid, history.draws),
    variations: generateVariations(grid, history.draws).map((variation) => ({
      ...variation, scores: evaluatePreparedGrid(variation.grid, history),
    })),
    descriptor: geometry,
    // Keep an extra candidate so Geometry can exclude the reference draw locally.
    neighbors: findNearestNeighbors(geometry, history.latestFirst, 11),
  };
};
