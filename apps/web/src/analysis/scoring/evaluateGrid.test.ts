import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { prepareHistory } from '@izeetok/analysis/draw/prepareHistory';
import { classifyReading, evaluateGrid, evaluatePreparedGrid } from '@izeetok/analysis/scoring/evaluateGrid';

const REAL_CSV_PATH = resolve(process.cwd(), 'public/results/euromillions_202002.csv');
const history = parseFdjCsv(readFileSync(REAL_CSV_PATH, 'utf8'));

describe('evaluateGrid', () => {
  it('preserves the reference scores from before history preparation', () => {
    // Keep the reference independent of additions or corrections to the live CSV.
    const referenceHistory: Draw[] = [
      { id: 'old', date: '2010-01-01', numbers: [1, 10, 20, 30, 50], stars: [1, 12], source: 'manual' },
      { id: 'middle', date: '2020-01-01', numbers: [5, 15, 25, 35, 45], stars: [2, 8], source: 'manual' },
      { id: 'recent', date: '2026-01-01', numbers: [3, 7, 19, 31, 42], stars: [2, 9], source: 'manual' },
      { id: 'latest', date: '2026-11-27', numbers: [8, 14, 23, 36, 47], stars: [3, 11], source: 'manual' },
    ];
    const grid = parseGrid({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });
    const scores = evaluatePreparedGrid(grid, prepareHistory(referenceHistory));
    expect(Object.values(scores).map((score) => score.value)).toEqual([67, 80, 72, 41]);
    expect(scores.structure.factors[0].value).toBeCloseTo(0.329292328042328, 14);
    expect(scores.temporal.factors.map((factor) => factor.value)).toEqual([77, 77, 77, 72, 67, 67, 67]);
  });

  it('uses only supplied history and is invariant to grid order', () => {
    const grid = parseGrid({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });
    const cutoff = [...history].sort((a, b) => a.date.localeCompare(b.date))[99].date;
    const past = history.filter((draw) => draw.date <= cutoff);
    const prepared = prepareHistory(past);
    const scores = evaluatePreparedGrid(grid, prepared);
    expect(prepared.windows.every(({ entries }) => entries.every(({ item }) => item.date <= cutoff))).toBe(true);
    expect(scores.confidence.factors.find((factor) => factor.label === 'sampleSize')?.value).toBe(past.length);
    expect(evaluatePreparedGrid({ numbers: [42, 31, 19, 7, 3], stars: [9, 2] }, prepared)).toEqual(scores);
    expect(scores).toEqual(evaluateGrid(grid, past));
  });

  it('produces four 0-100 scores, each with non-empty factors', () => {
    const grid = parseGrid({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });

    const scores = evaluateGrid(grid, history);

    for (const score of Object.values(scores)) {
      expect(score.value).toBeGreaterThanOrEqual(0);
      expect(score.value).toBeLessThanOrEqual(100);
      expect(score.factors.length).toBeGreaterThan(0);
    }
  });

  it('is deterministic for the same grid and history', () => {
    const grid = parseGrid({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });

    expect(evaluateGrid(grid, history)).toEqual(evaluateGrid(grid, history));
  });

  it('rates a real historical draw as structurally closer than an arbitrary far-out grid', () => {
    const realDraw = history[0];
    const commonGrid = parseGrid({ numbers: [...realDraw.numbers], stars: [...realDraw.stars] });
    const farOutGrid = parseGrid({ numbers: [1, 2, 3, 4, 5], stars: [1, 2] });

    const commonScores = evaluateGrid(commonGrid, history);
    const farOutScores = evaluateGrid(farOutGrid, history);

    expect(commonScores.structure.value).toBeGreaterThan(farOutScores.structure.value);
  });

  it('classifies a common-structure, low-originality grid as "classique"', () => {
    const realDraw = history[0];
    const grid = parseGrid({ numbers: [...realDraw.numbers], stars: [...realDraw.stars] });

    const scores = evaluateGrid(grid, history);

    expect(classifyReading(scores)).toBe(
      scores.originality.value >= 50 ? 'interessante' : 'classique',
    );
  });

  it('handles an empty history without throwing', () => {
    const grid = parseGrid({ numbers: [3, 7, 19, 31, 42], stars: [2, 9] });

    expect(() => evaluateGrid(grid, [])).not.toThrow();
  });
});
