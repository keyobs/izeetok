import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useDraws } from '../../hooks/useDraws.ts';
import {
  DEFAULT_RULES_STATE,
  RULE_KINDS,
  buildRulesFromState,
  clampRulesStateToText,
  parseClampedInt,
} from './core/strategyFormRules.ts';
import type { RulesState } from './core/strategyFormRules.ts';
import { runExperiment } from './core/runExperiment.ts';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import type { Strategy } from '../../analysis/strategy/Strategy.ts';
import { proposeGrids } from '../../analysis/strategy/proposeGrids.ts';
import { readSessionJSON, removeSessionItem, writeSessionJSON } from '../../utils/sessionStorage.ts';
import { CURRENT_TEST_STORAGE_KEY, PROPOSAL_COUNT_MAX, buildCurrentTest, parseCurrentTest } from './core/currentTest.ts';
import type { CurrentTest } from './core/currentTest.ts';

const DEFAULT_MONTE_CARLO_SAMPLES = '200';
const DEFAULT_WINDOW: TemporalWindow = 3;
export const SEED_MIN = 0;
export const SEED_MAX = 999999;
export const PERCENT_MIN = 0;
export const PERCENT_MAX = 100;
export const MONTE_CARLO_MIN = 1;
export const MONTE_CARLO_MAX = 2000;

export interface LaboratoryPageViewModel {
  isHistoryLoading: boolean;
  isDrawsError: boolean;
  onRetryDraws: () => void;
  strategyName: string;
  setStrategyName: Dispatch<SetStateAction<string>>;
  seed: string;
  onSeedChange: (value: string) => void;
  onRollSeed: () => void;
  rulesState: RulesState;
  updateRule: (kind: (typeof RULE_KINDS)[number], patch: Partial<RulesState[(typeof RULE_KINDS)[number]]>) => void;
  trainPercent: string;
  onTrainPercentChange: (value: string) => void;
  validationPercent: string;
  onValidationPercentChange: (value: string) => void;
  testPercent: number;
  // A single analysed period: picking one replaces the previous choice.
  selectedWindow: TemporalWindow;
  onSelectWindow: (window: TemporalWindow) => void;
  monteCarloSampleCount: string;
  onMonteCarloSampleCountChange: (value: string) => void;
  // The last launched test, restored from sessionStorage on load; null
  // until a test runs or after a reset.
  currentTest: CurrentTest | null;
  // True until a test runs, then again as soon as anything the test depends
  // on changes (seed, rules, test settings) - but not the strategy name,
  // which doesn't change the outcome.
  isDirty: boolean;
  onRunExperiment: () => void;
  // Forgets the current test (side panel included) but keeps the form as is.
  onResetTest: () => void;
}

export const useLaboratoryPage = (): LaboratoryPageViewModel => {
  // Read once: a stored test pre-fills the form with what it was run with.
  const [storedTest] = useState(() => parseCurrentTest(readSessionJSON(CURRENT_TEST_STORAGE_KEY)));
  const storedParams = storedTest?.params;

  const [strategyName, setStrategyName] = useState(storedParams?.strategyName ?? 'Ma stratégie');
  const [seed, setSeed] = useState(String(storedParams?.seed ?? 42));
  const [rulesState, setRulesState] = useState<RulesState>(storedParams?.rulesState ?? DEFAULT_RULES_STATE);
  const [trainPercent, setTrainPercent] = useState(String(storedParams?.trainPercent ?? 70));
  const [validationPercent, setValidationPercent] = useState(String(storedParams?.validationPercent ?? 15));
  const [selectedWindow, setSelectedWindow] = useState<TemporalWindow>(storedParams?.windows[0] ?? DEFAULT_WINDOW);
  const [monteCarloSampleCount, setMonteCarloSampleCount] = useState(
    String(storedParams?.monteCarloSampleCount ?? DEFAULT_MONTE_CARLO_SAMPLES),
  );
  const [currentTest, setCurrentTest] = useState<CurrentTest | null>(storedTest);
  const [isDirty, setIsDirty] = useState(storedTest === null);

  const markingDirty =
    <T>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setIsDirty(true);
    };

  const { draws, isLoading: isHistoryLoading, isError: isDrawsError, refetch: onRetryDraws } = useDraws();
  const testPercent =
    100 - parseClampedInt(trainPercent, PERCENT_MIN, PERCENT_MAX) - parseClampedInt(validationPercent, PERCENT_MIN, PERCENT_MAX);

  // Every field below mirrors the raw typed text verbatim, with no
  // parsing or bounds-checking - see the comment on RuleConfigState for
  // why. Bounds are enforced once, in onRunExperiment, right before these
  // numbers reach the math.
  const updateRule = (kind: (typeof RULE_KINDS)[number], patch: Partial<RulesState[typeof kind]>) => {
    setRulesState((previous) => ({ ...previous, [kind]: { ...previous[kind], ...patch } }));
    setIsDirty(true);
  };

  const onSelectWindow = (window: TemporalWindow) => {
    if (window === selectedWindow) return;
    setSelectedWindow(window);
    setIsDirty(true);
  };

  const onRunExperiment = () => {
    if (isHistoryLoading || isDrawsError || draws.length === 0) return;
    const clampedSeed = parseClampedInt(seed, SEED_MIN, SEED_MAX);
    const clampedTrainPercent = parseClampedInt(trainPercent, PERCENT_MIN, PERCENT_MAX);
    const clampedValidationPercent = parseClampedInt(validationPercent, PERCENT_MIN, PERCENT_MAX);
    const clampedMonteCarloSampleCount = parseClampedInt(monteCarloSampleCount, MONTE_CARLO_MIN, MONTE_CARLO_MAX);
    const clampedRulesState = clampRulesStateToText(rulesState);

    // Reflect back into state so the form displays exactly what was run,
    // rather than whatever out-of-bounds text was still sitting in a field.
    setSeed(String(clampedSeed));
    setTrainPercent(String(clampedTrainPercent));
    setValidationPercent(String(clampedValidationPercent));
    setMonteCarloSampleCount(String(clampedMonteCarloSampleCount));
    setRulesState(clampedRulesState);

    const strategy: Strategy = {
      id: crypto.randomUUID(),
      name: strategyName,
      rules: buildRulesFromState(clampedRulesState),
      seed: clampedSeed,
    };

    const experiment = runExperiment({
      strategy,
      draws,
      trainRatio: clampedTrainPercent / 100,
      validationRatio: clampedValidationPercent / 100,
      windows: [selectedWindow],
      monteCarloSampleCount: clampedMonteCarloSampleCount,
    });

    const params = {
      strategyName,
      seed: clampedSeed,
      rulesState: clampedRulesState,
      trainPercent: clampedTrainPercent,
      validationPercent: clampedValidationPercent,
      windows: [selectedWindow],
      monteCarloSampleCount: clampedMonteCarloSampleCount,
    };
    // Grids to play use the whole history: the next draw is the one to come.
    const proposals = proposeGrids(strategy, draws, PROPOSAL_COUNT_MAX);
    const test = buildCurrentTest(experiment, draws, params, proposals);
    writeSessionJSON(CURRENT_TEST_STORAGE_KEY, test);
    setCurrentTest(test);
    setIsDirty(false);
  };

  const onResetTest = () => {
    removeSessionItem(CURRENT_TEST_STORAGE_KEY);
    setCurrentTest(null);
    setIsDirty(true);
  };

  return {
    isHistoryLoading,
    isDrawsError,
    onRetryDraws,
    strategyName,
    setStrategyName,
    seed,
    onSeedChange: markingDirty(setSeed),
    onRollSeed: () => markingDirty(setSeed)(String(Math.floor(Math.random() * (SEED_MAX + 1)))),
    rulesState,
    updateRule,
    trainPercent,
    onTrainPercentChange: markingDirty(setTrainPercent),
    validationPercent,
    onValidationPercentChange: markingDirty(setValidationPercent),
    testPercent,
    selectedWindow,
    onSelectWindow,
    monteCarloSampleCount,
    onMonteCarloSampleCountChange: markingDirty(setMonteCarloSampleCount),
    currentTest,
    isDirty,
    onRunExperiment,
    onResetTest,
  };
};
