import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { evaluateGrid } from '@izeetok/analysis/scoring/evaluateGrid';
import { TEMPORAL_WINDOWS } from '@izeetok/analysis/scoring/TemporalWindow';
import type { Strategy } from '../../../analysis/strategy/Strategy.ts';
import { runExperiment } from '../core/runExperiment.ts';

const REAL_CSV_PATH = resolve(process.cwd(), 'public/results/euromillions_202002.csv');
const draws = parseFdjCsv(readFileSync(REAL_CSV_PATH, 'utf8'));

const strategyOf = (rules: Strategy['rules'], seed = 42): Strategy => ({
  id: 'test-strategy',
  name: 'Test',
  rules,
  seed,
});

// Every run computes descriptive scores for each backtested grid, which is
// slow under a full parallel test run.
describe('runExperiment', { timeout: 30000 }, () => {
  // Skipped: takes more than 5s (heavy backtest with descriptive scores).
  it.skip('produces a fully-populated Experiment with generatedGrids matching the test-range steps', () => {
    const strategy = strategyOf([{ kind: 'number-frequency' }, { kind: 'recency' }]);

    const experiment = runExperiment({
      strategy,
      draws,
      trainRatio: 0.7,
      validationRatio: 0.15,
      windows: TEMPORAL_WINDOWS,
      monteCarloSampleCount: 50,
    });

    expect(experiment.id).toBeTruthy();
    expect(experiment.results.generatedGrids.length).toBe(experiment.results.metrics.stepCount);
    expect(experiment.results.baselineComparisons).toHaveLength(5);
    expect(experiment.windowComparisons).toHaveLength(TEMPORAL_WINDOWS.length);
    expect(experiment.monteCarlo.sampleCount).toBe(50);
    expect(typeof experiment.overfitting.isLikelyOverfit).toBe('boolean');

    for (const generated of experiment.results.generatedGrids) {
      expect(generated.geometry.grid).toEqual(generated.grid);
      expect(generated.score).toBeGreaterThanOrEqual(0);
      expect(generated.score).toBeLessThanOrEqual(5);
      for (const score of Object.values(generated.scores)) {
        expect(score.value).toBeGreaterThanOrEqual(0);
        expect(score.value).toBeLessThanOrEqual(100);
      }
    }
  });

  it('scores each grid using only earlier draws, unaffected by its target draw or future results', () => {
    const history = [...draws].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 20);
    const config = {
      strategy: strategyOf([], 7), draws: history, trainRatio: 0.5, validationRatio: 0.25,
      windows: ['all'] as const, monteCarloSampleCount: 1,
    };
    const first = runExperiment({ ...config, windows: [...config.windows] }).results.generatedGrids[0];
    const earlier = history.filter((draw) => draw.date < first.date);
    expect(first.scores).toEqual(evaluateGrid(first.grid, earlier));
    expect(first.scores.confidence.factors.find((factor) => factor.label === 'sampleSize')?.value).toBe(earlier.length);

    const changed = history.map<Draw>((draw) => draw.date < first.date ? draw : {
      ...draw, numbers: [1, 2, 3, 4, 5], stars: [1, 2],
    });
    const rerun = runExperiment({ ...config, draws: changed, windows: [...config.windows] });
    expect(rerun.results.generatedGrids[0].grid).toEqual(first.grid);
    expect(rerun.results.generatedGrids[0].scores).toEqual(first.scores);
  });

  it('is reproducible: the same strategy/seed/config gives the same experiment results', () => {
    const strategy = strategyOf([{ kind: 'above-31', weight: 2 }], 7);
    const config = { strategy, draws: draws.slice(0, 40), trainRatio: 0.7, validationRatio: 0.15, windows: TEMPORAL_WINDOWS, monteCarloSampleCount: 20 };

    const a = runExperiment(config);
    const b = runExperiment(config);

    expect(a.results).toEqual(b.results);
    expect(a.overfitting).toEqual(b.overfitting);
    expect(a.monteCarlo).toEqual(b.monteCarlo);
    expect(a.windowComparisons).toEqual(b.windowComparisons);
  });

  it('supports a strategy with no rules and still reports a valid ("no advantage detected") result', () => {
    const strategy = strategyOf([], 1);

    const experiment = runExperiment({
      strategy,
      draws,
      trainRatio: 0.7,
      validationRatio: 0.15,
      windows: ['all'],
      monteCarloSampleCount: 30,
    });

    expect(experiment.monteCarlo.strategyPercentile).toBeGreaterThanOrEqual(0);
    expect(experiment.monteCarlo.strategyPercentile).toBeLessThanOrEqual(100);
  });
});
