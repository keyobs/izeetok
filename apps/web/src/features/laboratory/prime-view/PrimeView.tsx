import styles from './PrimeView.module.scss';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import type { LaboratoryPageViewModel } from '../useLaboratoryPage.ts';
import CurrentTestPanel from './resultPanel/CurrentTestPanel.tsx';
import RulesSection from './rules/RulesSection.tsx';
import StrategySection from './strategy/StrategySection.tsx';
import TestSettingsSection from './testSettings/TestSettingsSection.tsx';

// "Prime" view of the laboratory: the guided form on the left and, once a test
// exists, the current test panel on the right.
const PrimeView = ({
  isHistoryLoading,
  isDrawsError,
  strategyName,
  setStrategyName,
  seed,
  onSeedChange,
  onRollSeed,
  rulesState,
  updateRule,
  trainPercent,
  onTrainPercentChange,
  validationPercent,
  onValidationPercentChange,
  testPercent,
  selectedWindow,
  onSelectWindow,
  monteCarloSampleCount,
  onMonteCarloSampleCountChange,
  currentTest,
  isDirty,
  isRunning,
  runError,
  onRunExperiment,
  onResetTest,
}: LaboratoryPageViewModel) => {
  const isRunDisabled = !isDirty || isRunning || isHistoryLoading || isDrawsError;

  return (
    <div className={styles.layout}>
      <div className={styles.form}>
        <StrategySection
          strategyName={strategyName}
          setStrategyName={setStrategyName}
          seed={seed}
          onSeedChange={onSeedChange}
          onRollSeed={onRollSeed}
          onRun={onRunExperiment}
          isRunDisabled={isRunDisabled}
        />
        <RulesSection
          rulesState={rulesState}
          updateRule={updateRule}
          onRun={onRunExperiment}
          isRunDisabled={isRunDisabled}
        />
        <TestSettingsSection
          trainPercent={trainPercent}
          onTrainPercentChange={onTrainPercentChange}
          validationPercent={validationPercent}
          onValidationPercentChange={onValidationPercentChange}
          testPercent={testPercent}
          selectedWindow={selectedWindow}
          onSelectWindow={onSelectWindow}
          monteCarloSampleCount={monteCarloSampleCount}
          onMonteCarloSampleCountChange={onMonteCarloSampleCountChange}
          onRun={onRunExperiment}
          isRunDisabled={isRunDisabled}
        />

        <div className={styles.runBar}>
          <Button
            variant="contained"
            color="secondary"
            size="large"
            startIcon={isRunning ? <CircularProgress size={18} color="inherit" /> : <PlayArrowRounded />}
            onClick={onRunExperiment}
            disabled={isRunDisabled}
            data-testid="run-experiment-button"
          >
            {isRunning
              ? 'Calcul en cours…'
              : isDirty
                ? 'Lancer le test'
                : 'Test lancé · modifie un réglage pour relancer'}
          </Button>
          {runError && (
            <Alert severity="error" data-testid="run-error">
              {runError}
            </Alert>
          )}
        </div>
      </div>

      {currentTest && <CurrentTestPanel currentTest={currentTest} isRunning={isRunning} onReset={onResetTest} />}
    </div>
  );
};

export default PrimeView;
