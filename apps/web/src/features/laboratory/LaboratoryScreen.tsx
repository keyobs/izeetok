import styles from './LaboratoryPage.module.scss';
import type { ChangeEvent } from 'react';
import Button from '@mui/material/Button';
import Slider from '@mui/material/Slider';
import TextField from '@mui/material/TextField';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import CasinoRounded from '@mui/icons-material/CasinoRounded';
import ScienceRounded from '@mui/icons-material/ScienceRounded';
import { TEMPORAL_WINDOWS } from '@izeetok/analysis/scoring/TemporalWindow';
import type { StrategyRuleKind } from '../../analysis/strategy/Strategy.ts';
import { CHECK_KINDS, RULE_KINDS, SCORING_KINDS, parseClampedInt } from './strategyFormRules.ts';
import { windowLabel } from './windowLabel.ts';
import type { LaboratoryPageViewModel } from './useLaboratoryPage.ts';
import {
  MONTE_CARLO_MAX,
  MONTE_CARLO_MIN,
  PERCENT_MAX,
  PERCENT_MIN,
  SEED_MAX,
  SEED_MIN,
} from './useLaboratoryPage.ts';
import DataLoadError from '../../components/dataLoadError/DataLoadError.tsx';
import BubbleHelper from '../../components/feedbacks/BubbleHelper.tsx';
import ExperimentResults from './ExperimentResults.tsx';
import LabSection from './LabSection.tsx';
import RuleCard from './RuleCard.tsx';

const STRATEGY_NAME_MAX_LENGTH = 140;

const RULE_ACCENTS: Record<StrategyRuleKind, string> = {
  'number-frequency': 'var(--accent-temporal)',
  'star-frequency': 'var(--accent-originality)',
  recency: 'var(--accent-structure)',
  'repeat-from-previous': 'var(--accent-confidence)',
  'above-31': 'var(--accent-reference)',
  'decade-spread': 'var(--accent-structure)',
  'parity-target': 'var(--accent-confidence)',
  'sum-range': 'var(--accent-originality)',
};

const RULE_GROUPS: { id: string; kinds: StrategyRuleKind[] }[] = [
  { id: 'sliders', kinds: SCORING_KINDS },
  { id: 'checks', kinds: CHECK_KINDS },
  { id: 'range', kinds: ['sum-range'] },
];

const LaboratoryScreen = ({
  isHistoryLoading,
  isDrawsError,
  onRetryDraws,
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
  selectedWindows,
  toggleWindow,
  monteCarloSampleCount,
  onMonteCarloSampleCountChange,
  experiments,
  selectedExperiment,
  onSelectExperiment,
  isDirty,
  onRunExperiment,
  onExportExperiment,
}: LaboratoryPageViewModel) => {
  const isRunDisabled = !isDirty || isHistoryLoading || isDrawsError;
  const activeRuleCount = RULE_KINDS.filter((kind) => rulesState[kind].enabled).length;
  const train = parseClampedInt(trainPercent, PERCENT_MIN, PERCENT_MAX);
  const trainAndValidation = Math.min(PERCENT_MAX, train + parseClampedInt(validationPercent, PERCENT_MIN, PERCENT_MAX));
  const monteCarlo = parseClampedInt(monteCarloSampleCount, MONTE_CARLO_MIN, MONTE_CARLO_MAX);

  const onSplitChange = (value: number | number[]) => {
    if (!Array.isArray(value)) return;
    onTrainPercentChange(String(value[0]));
    onValidationPercentChange(String(value[1] - value[0]));
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerIcon} aria-hidden="true">
          <ScienceRounded />
        </span>
        <div>
          <h1 className={styles.title}>Laboratoire de stratégies</h1>
          <p className={styles.intro}>Ton idée fait-elle mieux que le hasard ? Teste-la sur les vrais tirages.</p>
        </div>
      </header>

      {isDrawsError && <DataLoadError onRetry={onRetryDraws} />}

      <div className={styles.form}>
        <LabSection
          id="strategie"
          step={1}
          title="Ta stratégie"
          subtitle="Donne-lui un nom et un point de départ."
          onRun={onRunExperiment}
          isRunDisabled={isRunDisabled}
          testId="strategy-builder"
          playTestId="play-strategy"
        >
          <div className={styles.strategyFields}>
            <label className={styles.field}>
              Nom
              <TextField
                value={strategyName}
                onChange={(event: ChangeEvent<HTMLInputElement>) => setStrategyName(event.target.value)}
                size="small"
                className={styles.nameInput}
                slotProps={{ htmlInput: { maxLength: STRATEGY_NAME_MAX_LENGTH, 'data-testid': 'strategy-name-input' } }}
              />
            </label>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>
                Seed
                <BubbleHelper
                  label="Aide : seed"
                  className={styles.help}
                  content="Le seed pilote le tirage au sort interne : à règles égales, le même seed reproduit exactement la même proposition. Change-le pour explorer d'autres possibilités."
                />
              </span>
              <div className={styles.seedRow}>
                <TextField
                  type="number"
                  value={seed}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => onSeedChange(event.target.value)}
                  size="small"
                  className={styles.seedInput}
                  slotProps={{
                    htmlInput: { min: SEED_MIN, max: SEED_MAX, step: 1, 'aria-label': 'Seed', 'data-testid': 'seed-input' },
                  }}
                />
                <button
                  type="button"
                  className={styles.rollButton}
                  onClick={onRollSeed}
                  aria-label="Seed au hasard"
                  data-testid="seed-roll-button"
                >
                  <CasinoRounded aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </LabSection>

        <LabSection
          id="regles"
          step={2}
          title="Les règles"
          subtitle="Active des règles et règle leur force."
          badge={
            <span className={styles.activeBadge} data-testid="active-rule-count">
              {activeRuleCount} active(s)
            </span>
          }
          onRun={onRunExperiment}
          isRunDisabled={isRunDisabled}
          testId="rules-builder"
          playTestId="play-rules"
        >
          <div className={styles.ruleGroups}>
            {RULE_GROUPS.map((group) => (
              <div key={group.id} className={styles.ruleGrid} data-testid={`rule-group-${group.id}`}>
                {group.kinds.map((kind) => (
                  <RuleCard
                    key={kind}
                    kind={kind}
                    config={rulesState[kind]}
                    accent={RULE_ACCENTS[kind]}
                    onChange={(patch) => updateRule(kind, patch)}
                  />
                ))}
              </div>
            ))}
          </div>
        </LabSection>

        <LabSection
          id="test"
          step={3}
          title="Le test"
          subtitle="Les réglages par défaut conviennent dans la plupart des cas."
          onRun={onRunExperiment}
          isRunDisabled={isRunDisabled}
          testId="experiment-config"
          playTestId="play-experiment"
        >
          <div className={styles.windowsRow}>
            <span className={styles.fieldLabel}>
              Périodes analysées
              <BubbleHelper
                label="Aide : périodes"
                className={styles.help}
                content="Les statistiques des règles sont calculées sur ces périodes. Aucune n'est privilégiée."
              />
            </span>
            <div className={styles.windowChips}>
              {TEMPORAL_WINDOWS.map((window) => (
                <button
                  key={String(window)}
                  type="button"
                  className={styles.windowChip}
                  aria-pressed={selectedWindows.includes(window)}
                  onClick={() => toggleWindow(window)}
                  data-testid={`window-toggle-${window}`}
                >
                  {windowLabel(window)}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.testSettings}>
            <div>
              <span className={styles.fieldLabel}>
                Découpage de l'historique
                <BubbleHelper
                  label="Aide : découpage"
                  className={styles.help}
                  content="Les tirages sont coupés en 3 périodes successives : entraînement, validation, puis test sur des tirages jamais vus."
                />
              </span>
              <Slider
                value={[train, trainAndValidation]}
                min={PERCENT_MIN}
                max={PERCENT_MAX}
                disableSwap
                track={false}
                onChange={(_, value) => onSplitChange(value)}
                getAriaLabel={(index) => (index === 0 ? "Fin de l'entraînement" : 'Fin de la validation')}
                sx={{
                  '& .MuiSlider-rail': {
                    background: `linear-gradient(to right, var(--accent-temporal) ${train}%, var(--accent-structure) ${train}% ${trainAndValidation}%, var(--accent-confidence) ${trainAndValidation}%)`,
                  },
                }}
                color="secondary"
                data-testid="history-split-slider"
              />
              <div className={styles.splitLegend}>
                <span>
                  <i className={styles.trainDot} />
                  Entraînement <strong>{train}%</strong>
                </span>
                <span>
                  <i className={styles.validationDot} />
                  Valid. <strong>{trainAndValidation - train}%</strong>
                </span>
                <span data-testid="test-percent-display">
                  <i className={styles.testDot} />
                  Test <strong>{testPercent}%</strong>
                </span>
              </div>
            </div>
            <div>
              <span className={styles.fieldLabel}>
                Simulations de hasard
                <BubbleHelper
                  label="Aide : simulations"
                  className={styles.help}
                  content="Méthode Monte Carlo : ta stratégie est comparée à autant de stratégies tirées au hasard. Plus il y en a, plus c'est fiable, mais plus c'est long."
                />
                <strong className={styles.settingValue}>{monteCarlo}</strong>
              </span>
              <Slider
                value={monteCarlo}
                min={MONTE_CARLO_MIN}
                max={MONTE_CARLO_MAX}
                onChange={(_, value) => onMonteCarloSampleCountChange(String(value))}
                color="secondary"
                slotProps={{ input: { 'aria-label': 'Simulations Monte Carlo' } }}
                data-testid="monte-carlo-samples-slider"
              />
              <div className={styles.scale}>
                <span>Rapide</span>
                <span>Précis</span>
              </div>
            </div>
          </div>
        </LabSection>

        <div className={styles.runBar}>
          <Button
            variant="contained"
            color="secondary"
            size="large"
            startIcon={<PlayArrowRounded />}
            onClick={onRunExperiment}
            disabled={isRunDisabled}
            data-testid="run-experiment-button"
          >
            {isDirty ? 'Lancer le test' : 'Test lancé · modifie un réglage pour relancer'}
          </Button>
        </div>
      </div>

      {experiments.length > 0 && (
        <section className={styles.section} data-testid="experiments-list">
          <h2>Expériences de cette session ({experiments.length})</h2>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Stratégie</th>
                  <th>Seed</th>
                  <th>Numéros moy. (test)</th>
                  <th>Percentile Monte Carlo</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {experiments.map((experiment) => (
                  <tr key={experiment.id} data-testid="experiment-row">
                    <td>{experiment.strategy.name}</td>
                    <td>{experiment.seed}</td>
                    <td>{experiment.results.metrics.meanMatchedNumbers.toFixed(2)}</td>
                    <td>{experiment.monteCarlo.strategyPercentile.toFixed(0)}e</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => onSelectExperiment(experiment.id)}
                        data-testid="select-experiment-button"
                      >
                        Voir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedExperiment && <ExperimentResults experiment={selectedExperiment} onExport={onExportExperiment} />}
    </div>
  );
};

export default LaboratoryScreen;
