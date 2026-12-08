import type { Draw } from '@izeetok/analysis/draw/Draw';
import { prepareHistory } from '@izeetok/analysis/draw/prepareHistory';
import type { EvaluationScores } from '@izeetok/analysis/scoring/evaluateGrid';
import { evaluatePreparedGrid } from '@izeetok/analysis/scoring/evaluateGrid';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import type { FeatureVector } from '@izeetok/analysis/features/FeatureExtractor';
import { extractFeatures } from '@izeetok/analysis/features/FeatureExtractor';
import type { GeometryDescriptor } from '@izeetok/analysis/geometry/GeometryDescriptor';
import { buildGeometryDescriptor } from '@izeetok/analysis/geometry/GeometryDescriptor';
import type { Strategy } from '../../../analysis/strategy/Strategy.ts';
import { proposeGrid } from '../../../analysis/strategy/proposeGrid.ts';
import { filterByWindow, latestDrawDate } from '@izeetok/analysis/scoring/TemporalWindow';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import type { BaselineComparison } from '../../../analysis/backtest/compareBaselines.ts';
import { compareBaselines } from '../../../analysis/backtest/compareBaselines.ts';
import type { OverfittingSignal } from '../../../analysis/backtest/detectOverfitting.ts';
import { detectOverfitting } from '../../../analysis/backtest/detectOverfitting.ts';
import type { MonteCarloResult } from '../../../analysis/backtest/runMonteCarloComparison.ts';
import { runMonteCarloComparison } from '../../../analysis/backtest/runMonteCarloComparison.ts';
import type { BacktestMetrics, DateRange } from '../../../analysis/backtest/runWalkForwardBacktest.ts';
import { runWalkForwardBacktest } from '../../../analysis/backtest/runWalkForwardBacktest.ts';
import type { TrainValidationTestRanges } from '../../../analysis/backtest/splitDateRanges.ts';
import { splitDateRanges } from '../../../analysis/backtest/splitDateRanges.ts';

const DATASET_VERSION = 'fdj-euromillions-2020-2026';
const MODEL_VERSION = 'izeetok-v2-strategy-1';

export interface EvaluatedGrid {
  grid: Grid;
  date: string;
  features: FeatureVector;
  geometry: GeometryDescriptor;
  score?: number;
  scores: EvaluationScores;
}

export interface ExperimentResult {
  generatedGrids: EvaluatedGrid[];
  metrics: BacktestMetrics;
  baselineComparisons: BaselineComparison[];
}

export interface WindowComparison {
  window: TemporalWindow;
  metrics: BacktestMetrics;
}

export interface Experiment {
  id: string;
  createdAt: string;
  datasetVersion: string;
  modelVersion: string;
  seed: number;
  trainRange: DateRange;
  validationRange: DateRange;
  testRange: DateRange;
  windows: TemporalWindow[];
  strategy: Strategy;
  results: ExperimentResult;
  overfitting: OverfittingSignal;
  monteCarlo: MonteCarloResult;
  windowComparisons: WindowComparison[];
}

export interface RunExperimentConfig {
  strategy: Strategy;
  draws: Draw[];
  trainRatio: number;
  validationRatio: number;
  windows: TemporalWindow[];
  monteCarloSampleCount: number;
}

const rangesFor = (
  window: TemporalWindow,
  draws: Draw[],
  referenceDate: Date,
): DateRange => {
  const windowDraws = filterByWindow(draws, window, referenceDate).sort((a, b) => a.date.localeCompare(b.date));
  const fallback = referenceDate.toISOString().slice(0, 10);

  return windowDraws.length > 0
    ? { start: windowDraws[0].date, end: windowDraws[windowDraws.length - 1].date }
    : { start: fallback, end: fallback };
};

export const runExperiment = (config: RunExperimentConfig): Experiment => {
  const { strategy, draws, trainRatio, validationRatio, windows, monteCarloSampleCount } = config;
  const { train, validation, test }: TrainValidationTestRanges = splitDateRanges(draws, trainRatio, validationRatio);
  const propose = (history: Draw[]): Grid => proposeGrid(strategy, history);

  const trainResult = runWalkForwardBacktest(propose, draws, train);
  const validationResult = runWalkForwardBacktest(propose, draws, validation);
  const testResult = runWalkForwardBacktest(propose, draws, test);

  const overfitting = detectOverfitting(trainResult.metrics, validationResult.metrics, testResult.metrics);
  const baselineComparisons = compareBaselines(draws, test, strategy.seed);
  const monteCarlo = runMonteCarloComparison(
    testResult.metrics.meanMatchedNumbers,
    draws,
    test,
    monteCarloSampleCount,
    strategy.seed,
  );

  const descriptors = new Map(draws.map((draw) => [gridKey(draw)!, buildGeometryDescriptor(draw)]));
  const generatedGrids: EvaluatedGrid[] = testResult.steps.map((step) => {
    const geometry = buildGeometryDescriptor(step.proposedGrid);
    // Scores use only the history available before the proposed draw date.
    const history = prepareHistory(draws.filter((draw) => draw.date < step.date), descriptors);
    return {
      grid: step.proposedGrid,
      date: step.date,
      features: extractFeatures(step.proposedGrid),
      geometry,
      score: step.matchedNumbers,
      scores: evaluatePreparedGrid(step.proposedGrid, history, geometry),
    };
  });

  const referenceDate = latestDrawDate(draws);
  const windowComparisons: WindowComparison[] = windows.map((window) => ({
    window,
    metrics: runWalkForwardBacktest(propose, draws, rangesFor(window, draws, referenceDate)).metrics,
  }));

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    datasetVersion: DATASET_VERSION,
    modelVersion: MODEL_VERSION,
    seed: strategy.seed,
    trainRange: train,
    validationRange: validation,
    testRange: test,
    windows,
    strategy,
    results: { generatedGrids, metrics: testResult.metrics, baselineComparisons },
    overfitting,
    monteCarlo,
    windowComparisons,
  };
};
