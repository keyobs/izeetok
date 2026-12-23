import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { Strategy } from '../../../analysis/strategy/Strategy.ts';
import { proposeGrids } from '../../../analysis/strategy/proposeGrids.ts';
import { runExperiment } from './runExperiment.ts';
import { PROPOSAL_COUNT_MAX, buildCurrentTest } from './currentTest.ts';
import type { CurrentTest, CurrentTestParams } from './currentTest.ts';

export interface CurrentTestRequest {
  strategy: Strategy;
  draws: Draw[];
  params: CurrentTestParams;
}

// The whole laboratory computation: the walk-forward backtest, then the grids
// to play, folded into the light current test the page keeps and stores.
export const computeCurrentTest = ({ strategy, draws, params }: CurrentTestRequest): CurrentTest => {
  const experiment = runExperiment({
    strategy,
    draws,
    trainRatio: params.trainPercent / 100,
    validationRatio: params.validationPercent / 100,
    windows: params.windows,
    monteCarloSampleCount: params.monteCarloSampleCount,
  });
  // Grids to play use the whole history: the next draw is the one to come.
  const proposals = proposeGrids(strategy, draws, PROPOSAL_COUNT_MAX);
  return buildCurrentTest(experiment, draws, params, proposals);
};
