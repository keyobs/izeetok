import { z } from 'zod';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { TEMPORAL_WINDOWS } from '@izeetok/analysis/scoring/TemporalWindow';
import type { Experiment } from './runExperiment.ts';
import { RULE_KINDS } from './strategyFormRules.ts';

// The "current test" is the last launched test, frozen: what was asked
// (params) and a light copy of what the backtest produced. It is kept in
// sessionStorage so the side panel survives a reload. Features and geometry
// of each grid are left out on purpose - they weigh a lot and the Simple
// view doesn't show them.

export const CURRENT_TEST_STORAGE_KEY = 'izeetok.laboratory.currentTest';

// Bump when the shape changes: an older stored test is then ignored instead
// of breaking the page.
const CURRENT_TEST_VERSION = 3;

// Grids to play: all are computed at launch, the panel shows 1 to 7 of them.
export const PROPOSAL_COUNT_MIN = 1;
export const PROPOSAL_COUNT_MAX = 7;
export const PROPOSAL_COUNT_DEFAULT = 5;

const ruleConfigSchema = z.object({
  enabled: z.boolean(),
  weight: z.string(),
  min: z.string().optional(),
  max: z.string().optional(),
  oddCount: z.string().optional(),
});

const rulesStateSchema = z.object(
  Object.fromEntries(RULE_KINDS.map((kind) => [kind, ruleConfigSchema])) as Record<
    (typeof RULE_KINDS)[number],
    typeof ruleConfigSchema
  >,
);

const gridSchema = z.object({
  numbers: z.array(z.number().int()),
  stars: z.array(z.number().int()),
});

const scoreValueSchema = z.number().min(0).max(100);

const currentTestSchema = z.object({
  version: z.literal(CURRENT_TEST_VERSION),
  createdAt: z.string(),
  params: z.object({
    strategyName: z.string(),
    seed: z.number().int(),
    rulesState: rulesStateSchema,
    trainPercent: z.number().int(),
    validationPercent: z.number().int(),
    windows: z.array(z.literal(TEMPORAL_WINDOWS)),
    monteCarloSampleCount: z.number().int(),
  }),
  meanMatchedNumbers: z.number(),
  meanMatchedStars: z.number(),
  // Grids to play for the next draw, built with the rules on the whole history.
  proposals: z.array(gridSchema).max(PROPOSAL_COUNT_MAX),
  // One row per backtested draw of the test period, most recent first.
  draws: z.array(
    z.object({
      date: z.string(),
      proposed: gridSchema,
      actual: gridSchema,
      matchedNumbers: z.number().int(),
      matchedStars: z.number().int(),
      // Descriptive scores of the proposed grid, out of 100, computed with
      // the draws strictly before that date.
      scores: z.object({
        structure: scoreValueSchema,
        originality: scoreValueSchema,
        temporal: scoreValueSchema,
        confidence: scoreValueSchema,
      }),
    }),
  ),
});

export type CurrentTest = z.infer<typeof currentTestSchema>;
export type CurrentTestParams = CurrentTest['params'];
export type BacktestDrawRow = CurrentTest['draws'][number];

export const parseCurrentTest = (raw: unknown): CurrentTest | null => {
  const result = currentTestSchema.safeParse(raw);
  return result.success ? result.data : null;
};

const countCommon = (left: number[], right: number[]): number => left.filter((value) => right.includes(value)).length;

export const buildCurrentTest = (
  experiment: Experiment,
  draws: Draw[],
  params: CurrentTestParams,
  proposals: Grid[],
): CurrentTest => {
  const drawsByDate = new Map(draws.map((draw) => [draw.date, draw]));

  const rows: BacktestDrawRow[] = experiment.results.generatedGrids.flatMap((evaluated) => {
    const actual = drawsByDate.get(evaluated.date);
    if (!actual) return [];
    return [
      {
        date: evaluated.date,
        proposed: { numbers: [...evaluated.grid.numbers], stars: [...evaluated.grid.stars] },
        actual: { numbers: [...actual.numbers], stars: [...actual.stars] },
        matchedNumbers: countCommon(evaluated.grid.numbers, actual.numbers),
        matchedStars: countCommon(evaluated.grid.stars, actual.stars),
        scores: {
          structure: evaluated.scores.structure.value,
          originality: evaluated.scores.originality.value,
          temporal: evaluated.scores.temporal.value,
          confidence: evaluated.scores.confidence.value,
        },
      },
    ];
  });

  return {
    version: CURRENT_TEST_VERSION,
    createdAt: experiment.createdAt,
    params,
    meanMatchedNumbers: experiment.results.metrics.meanMatchedNumbers,
    meanMatchedStars: experiment.results.metrics.meanMatchedStars,
    proposals: proposals.map((grid) => ({ numbers: [...grid.numbers], stars: [...grid.stars] })),
    draws: rows.sort((a, b) => b.date.localeCompare(a.date)),
  };
};
