import styles from './RuleCard.module.scss';
import type { CSSProperties } from 'react';
import Checkbox from '@mui/material/Checkbox';
import Slider from '@mui/material/Slider';
import type { StrategyRuleKind } from '../../../../analysis/strategy/Strategy.ts';
import {
  ODD_COUNT_MAX,
  ODD_COUNT_MIN,
  RULE_DESCRIPTIONS,
  RULE_LABELS,
  SUM_MAX,
  SUM_MIN,
  WEIGHT_MAX,
  WEIGHT_MIN,
  WEIGHT_SCALE_LABELS,
  parseClampedInt,
} from '../../core/strategyFormRules.ts';
import type { RuleConfigState } from '../../core/strategyFormRules.ts';
import BubbleHelper from '../../../../components/feedbacks/BubbleHelper.tsx';

interface RuleCardProps {
  kind: StrategyRuleKind;
  config: RuleConfigState;
  accent: string;
  onChange: (patch: Partial<RuleConfigState>) => void;
}

const ODD_COUNTS = Array.from({ length: ODD_COUNT_MAX - ODD_COUNT_MIN + 1 }, (_, index) => ODD_COUNT_MIN + index);

const RuleCard = ({ kind, config, accent, onChange }: RuleCardProps) => {
  const label = RULE_LABELS[kind];
  const scale = WEIGHT_SCALE_LABELS[kind];
  const disabled = !config.enabled;
  const weight = parseClampedInt(config.weight, WEIGHT_MIN, WEIGHT_MAX);
  const sumMin = parseClampedInt(config.min, SUM_MIN, SUM_MAX);
  const sumMax = parseClampedInt(config.max, SUM_MIN, SUM_MAX);
  const oddCount = parseClampedInt(config.oddCount, ODD_COUNT_MIN, ODD_COUNT_MAX);

  // The weight track grows from the neutral centre toward the thumb.
  const weightPercent = (weight - WEIGHT_MIN) / (WEIGHT_MAX - WEIGHT_MIN) * 100;
  const trackFrom = Math.min(50, weightPercent);
  const trackTo = Math.max(50, weightPercent);

  // Declared apart from the JSX: MUI's slot typing rejects data-* keys in an
  // inline object literal, but they reach the native input all the same.
  const toggleInputProps = { 'data-testid': `rule-toggle-${kind}` };
  const weightInputProps = { 'aria-label': `Force : ${label}`, 'data-testid': `rule-weight-${kind}` };

  let valueText: string | null = null;
  if (scale) valueText = `${weight > 0 ? '+' : ''}${weight}`;
  if (kind === 'sum-range') valueText = `${sumMin}–${sumMax}`;
  if (kind === 'parity-target') valueText = `${oddCount} / 5`;

  return (
    <div
      className={`${styles.card} ${disabled ? styles.off : ''}`}
      style={disabled ? undefined : ({ '--rule-accent': accent } as CSSProperties)}
      data-testid={`rule-card-${kind}`}
    >
      <div className={styles.head}>
        <label className={styles.toggle}>
          <Checkbox
            checked={config.enabled}
            onChange={(_, checked) => onChange({ enabled: checked })}
            color="secondary"
            size="small"
            slotProps={{ input: toggleInputProps }}
          />
          {label}
        </label>
        <BubbleHelper content={RULE_DESCRIPTIONS[kind]} label={`Aide : ${label}`} className={styles.help} />
        {valueText && <span className={styles.badge}>{valueText}</span>}
      </div>

      {scale && (
        <div>
          <Slider
            value={weight}
            min={WEIGHT_MIN}
            max={WEIGHT_MAX}
            track={false}
            disabled={disabled}
            sx={{
              color: 'var(--rule-accent)',
              '& .MuiSlider-rail': {
                background: `linear-gradient(to right, var(--border-strong) ${trackFrom}%, var(--rule-accent) ${trackFrom}% ${trackTo}%, var(--border-strong) ${trackTo}%)`,
              },
            }}
            onChange={(_, value) => onChange({ weight: String(value) })}
            className={styles.slider}
            slotProps={{ input: weightInputProps }}
          />
          <div className={styles.scale}>
            <span>← {scale.negative}</span>
            <span>{scale.positive} →</span>
          </div>
        </div>
      )}

      {kind === 'parity-target' && (
        <div className={styles.chips} role="group" aria-label="Nombre de numéros impairs">
          {ODD_COUNTS.map((count) => (
            <button
              key={count}
              type="button"
              className={styles.chip}
              aria-pressed={count === oddCount}
              disabled={disabled}
              onClick={() => onChange({ oddCount: String(count) })}
              data-testid={`parity-option-${count}`}
            >
              {count}
            </button>
          ))}
        </div>
      )}

      {kind === 'sum-range' && (
        <div>
          <Slider
            value={[sumMin, sumMax]}
            min={SUM_MIN}
            max={SUM_MAX}
            disableSwap
            disabled={disabled}
            sx={{ color: 'var(--rule-accent)' }}
            onChange={(_, value) => {
              if (!Array.isArray(value)) return;
              onChange({ min: String(value[0]), max: String(value[1]) });
            }}
            getAriaLabel={(index) => (index === 0 ? 'Somme minimum' : 'Somme maximum')}
            className={styles.slider}
            data-testid="rule-sum-range-slider"
          />
          <div className={styles.scale}>
            <span>{SUM_MIN}</span>
            <span>{SUM_MAX}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default RuleCard;
