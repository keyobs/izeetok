import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { createSeededRandom } from '../random/seededRandom.ts';
import type { Strategy } from './Strategy.ts';
import { applyConstraints, proposeGrid, scoreNumbers, scoreStars } from './proposeGrid.ts';

// How strongly sampling follows the rule scores: the best-scored value is
// e^SHARPNESS (~55x) more likely to be drawn than the worst-scored one.
// With no scoring rule every value scores the same and sampling is uniform.
const SAMPLING_SHARPNESS = 4;

// Gives up after this many draws per requested grid, so a strategy that can
// only produce a few distinct grids still returns instead of looping forever.
const MAX_ATTEMPTS_PER_GRID = 50;

// Scores have no fixed scale (weights go up to +-100), so they are first
// brought back to [0, 1] before being turned into sampling weights.
const samplingWeights = (scores: Record<number, number>): Map<number, number> => {
  const values = Object.values(scores);
  const lowest = Math.min(...values);
  const span = Math.max(...values) - lowest || 1;
  return new Map(
    Object.entries(scores).map(([value, score]) => [
      Number(value),
      Math.exp((SAMPLING_SHARPNESS * (score - lowest)) / span),
    ]),
  );
};

const sampleWithoutReplacement = (weights: Map<number, number>, count: number, random: () => number): number[] => {
  const remaining = new Map(weights);
  const picked: number[] = [];
  while (picked.length < count && remaining.size > 0) {
    const total = [...remaining.values()].reduce((sum, weight) => sum + weight, 0);
    let threshold = random() * total;
    let choice = [...remaining.keys()][remaining.size - 1];
    for (const [value, weight] of remaining) {
      threshold -= weight;
      if (threshold <= 0) {
        choice = value;
        break;
      }
    }
    picked.push(choice);
    remaining.delete(choice);
  }
  return picked;
};

const keyOf = (grid: Grid): string => `${grid.numbers.join('-')}|${grid.stars.join('-')}`;

/**
 * Grids to play for the next draw, all distinct. The first one is exactly
 * proposeGrid's (the grid the backtest evaluates); the others are drawn at
 * random, favouring numbers and stars the rules score highly, then adjusted
 * by the constraint rules like any proposal. Same strategy and history give
 * the same grids. May return fewer than `count` grids when the rules leave
 * too little room for distinct ones.
 */
export const proposeGrids = (strategy: Strategy, history: Draw[], count: number): Grid[] => {
  if (count <= 0) return [];

  const first = proposeGrid(strategy, history);
  const grids: Grid[] = [first];
  const seen = new Set([keyOf(first)]);

  const numberScores = scoreNumbers(strategy.rules, history);
  const numberWeights = samplingWeights(numberScores);
  const starWeights = samplingWeights(scoreStars(strategy.rules, history));
  // A stream distinct from proposeGrid's, still derived from the seed.
  const random = createSeededRandom(strategy.seed + 1);

  for (let attempt = 0; grids.length < count && attempt < count * MAX_ATTEMPTS_PER_GRID; attempt += 1) {
    const numbers = applyConstraints(
      sampleWithoutReplacement(numberWeights, 5, random).sort((a, b) => a - b),
      numberScores,
      strategy.rules,
    );
    const grid = parseGrid({ numbers, stars: sampleWithoutReplacement(starWeights, 2, random) });
    const key = keyOf(grid);
    if (!seen.has(key)) {
      seen.add(key);
      grids.push(grid);
    }
  }

  return grids;
};
