import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { runExperiment } from '../core/runExperiment.ts';
import { buildCurrentTest, parseCurrentTest } from '../core/currentTest.ts';
import type { CurrentTestParams } from '../core/currentTest.ts';
import { DEFAULT_RULES_STATE, buildRulesFromState } from '../core/strategyFormRules.ts';

const REAL_CSV_PATH = resolve(process.cwd(), 'public/results/euromillions_202002.csv');
const draws = parseFdjCsv(readFileSync(REAL_CSV_PATH, 'utf8'));

const params: CurrentTestParams = {
  strategyName: 'Ma stratégie',
  seed: 42,
  rulesState: DEFAULT_RULES_STATE,
  trainPercent: 70,
  validationPercent: 15,
  windows: ['all', 3],
  monteCarloSampleCount: 10,
};

const experiment = runExperiment({
  strategy: { id: 's', name: params.strategyName, rules: buildRulesFromState(DEFAULT_RULES_STATE), seed: 42 },
  draws,
  trainRatio: 0.7,
  validationRatio: 0.15,
  windows: params.windows,
  monteCarloSampleCount: params.monteCarloSampleCount,
});

describe('buildCurrentTest', () => {
  const test = buildCurrentTest(experiment, draws, params, []);

  it('keeps one row per backtested draw, most recent first', () => {
    expect(test.draws).toHaveLength(experiment.results.generatedGrids.length);
    const dates = test.draws.map((row) => row.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('pairs each proposed grid with the actual draw of that date and counts what they share', () => {
    for (const row of test.draws) {
      const actual = draws.find((draw) => draw.date === row.date);
      expect(row.actual).toEqual({ numbers: actual?.numbers, stars: actual?.stars });
      expect(row.matchedNumbers).toBe(row.proposed.numbers.filter((n) => row.actual.numbers.includes(n)).length);
      expect(row.matchedStars).toBe(row.proposed.stars.filter((s) => row.actual.stars.includes(s)).length);
    }
  });

  it('keeps the descriptive scores of each proposed grid', () => {
    const byDate = new Map(experiment.results.generatedGrids.map((generated) => [generated.date, generated.scores]));
    for (const row of test.draws) {
      const scores = byDate.get(row.date);
      expect(row.scores).toEqual({
        structure: scores?.structure.value,
        originality: scores?.originality.value,
        temporal: scores?.temporal.value,
        confidence: scores?.confidence.value,
      });
    }
  });

  it('matches the backtest metrics and freezes the params', () => {
    expect(test.meanMatchedNumbers).toBe(experiment.results.metrics.meanMatchedNumbers);
    const meanFromRows = test.draws.reduce((sum, row) => sum + row.matchedNumbers, 0) / test.draws.length;
    expect(test.meanMatchedNumbers).toBeCloseTo(meanFromRows);
    expect(test.params).toEqual(params);
  });

  it('survives a JSON round trip through parseCurrentTest', () => {
    expect(parseCurrentTest(JSON.parse(JSON.stringify(test)))).toEqual(test);
  });
});

describe('parseCurrentTest', () => {
  it('rejects anything that is not a current test of the expected version', () => {
    const valid = JSON.parse(JSON.stringify(buildCurrentTest(experiment, draws, params, [])));

    expect(parseCurrentTest(null)).toBeNull();
    expect(parseCurrentTest('nope')).toBeNull();
    expect(parseCurrentTest({ ...valid, version: 0 })).toBeNull();
    expect(parseCurrentTest({ ...valid, params: { ...valid.params, windows: [7] } })).toBeNull();
  });
});
