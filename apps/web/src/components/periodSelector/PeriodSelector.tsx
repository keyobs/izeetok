import styles from './PeriodSelector.module.scss';
import { TEMPORAL_WINDOWS } from '@izeetok/analysis/scoring/TemporalWindow';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import { periodLabel } from './periodLabel.ts';

interface PeriodSelectorProps {
  selected: TemporalWindow;
  onSelect: (window: TemporalWindow) => void;
  // Name the group with a visible label (labelledBy) or, failing that, ariaLabel.
  ariaLabel?: string;
  ariaLabelledBy?: string;
}

/** The analysed period, from the last year to the whole history. */
const PeriodSelector = ({ selected, onSelect, ariaLabel, ariaLabelledBy }: PeriodSelectorProps) => (
  <div className={styles.choices} role="radiogroup" aria-label={ariaLabelledBy ? undefined : ariaLabel ?? 'Période'} aria-labelledby={ariaLabelledBy}>
    {TEMPORAL_WINDOWS.map((window) => (
      <button
        key={window}
        type="button"
        role="radio"
        className={styles.choice}
        aria-checked={selected === window}
        onClick={() => onSelect(window)}
        data-testid={`window-toggle-${window}`}
      >
        {periodLabel(window)}
      </button>
    ))}
  </div>
);

export default PeriodSelector;
