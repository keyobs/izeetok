import fields from '../shared/fields.module.scss';
import styles from './TestSettingsSection.module.scss';
import Slider from '@mui/material/Slider';
import { TEMPORAL_WINDOWS } from '@izeetok/analysis/scoring/TemporalWindow';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import { parseClampedInt } from '../../core/strategyFormRules.ts';
import { windowLabel } from '../../core/windowLabel.ts';
import { MONTE_CARLO_MAX, MONTE_CARLO_MIN, PERCENT_MAX, PERCENT_MIN } from '../../useLaboratoryPage.ts';
import BubbleHelper from '../../../../components/feedbacks/BubbleHelper.tsx';
import LabSection from '../shared/LabSection.tsx';

interface TestSettingsSectionProps {
  trainPercent: string;
  onTrainPercentChange: (value: string) => void;
  validationPercent: string;
  onValidationPercentChange: (value: string) => void;
  testPercent: number;
  selectedWindow: TemporalWindow;
  onSelectWindow: (window: TemporalWindow) => void;
  monteCarloSampleCount: string;
  onMonteCarloSampleCountChange: (value: string) => void;
  onRun: () => void;
  isRunDisabled: boolean;
}

const TestSettingsSection = ({
  trainPercent,
  onTrainPercentChange,
  validationPercent,
  onValidationPercentChange,
  testPercent,
  selectedWindow,
  onSelectWindow,
  monteCarloSampleCount,
  onMonteCarloSampleCountChange,
  onRun,
  isRunDisabled,
}: TestSettingsSectionProps) => {
  const train = parseClampedInt(trainPercent, PERCENT_MIN, PERCENT_MAX);
  const trainAndValidation = Math.min(PERCENT_MAX, train + parseClampedInt(validationPercent, PERCENT_MIN, PERCENT_MAX));
  const monteCarlo = parseClampedInt(monteCarloSampleCount, MONTE_CARLO_MIN, MONTE_CARLO_MAX);

  const onSplitChange = (value: number | number[]) => {
    if (!Array.isArray(value)) return;
    onTrainPercentChange(String(value[0]));
    onValidationPercentChange(String(value[1] - value[0]));
  };

  return (
    <LabSection
      id="test"
      step={3}
      title="Le test"
      subtitle="Les réglages par défaut conviennent dans la plupart des cas."
      onRun={onRun}
      isRunDisabled={isRunDisabled}
      testId="experiment-config"
      playTestId="play-experiment"
    >
      <div className={styles.windowsRow}>
        <span className={fields.fieldLabel} id="windows-label">
          Période analysée
          <BubbleHelper
            label="Aide : périodes"
            className={fields.help}
            content="Les statistiques des règles sont calculées sur cette période."
          />
        </span>
        <div className={styles.windowChips} role="radiogroup" aria-labelledby="windows-label">
          {TEMPORAL_WINDOWS.map((window) => (
            <button
              key={String(window)}
              type="button"
              className={styles.windowChip}
              role="radio"
              aria-checked={selectedWindow === window}
              onClick={() => onSelectWindow(window)}
              data-testid={`window-toggle-${window}`}
            >
              {windowLabel(window)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.testSettings}>
        <div>
          <span className={fields.fieldLabel}>
            Découpage de l'historique
            <BubbleHelper
              label="Aide : découpage"
              className={fields.help}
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
          <span className={fields.fieldLabel}>
            Simulations de hasard
            <BubbleHelper
              label="Aide : simulations"
              className={fields.help}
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
          <div className={fields.scale}>
            <span>Rapide</span>
            <span>Précis</span>
          </div>
        </div>
      </div>
    </LabSection>
  );
};

export default TestSettingsSection;
