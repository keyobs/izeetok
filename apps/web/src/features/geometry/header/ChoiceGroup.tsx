import styles from './ChoiceGroup.module.scss';

interface Choice<T> {
  value: T;
  label: string;
  disabledReason?: string;
}

interface ChoiceGroupProps<T> {
  label: string;
  ariaLabel: string;
  choices: Choice<T>[];
  selected: T;
  onSelect: (value: T) => void;
  testIdPrefix: string;
}

const ChoiceGroup = <T extends string | number>({ label, ariaLabel, choices, selected, onSelect, testIdPrefix }: ChoiceGroupProps<T>) => (
  <div className={styles.group}>
    <span className={styles.label} aria-hidden="true">{label}</span>
    <div className={styles.choices} role="radiogroup" aria-label={ariaLabel}>
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          role="radio"
          className={styles.choice}
          aria-checked={selected === choice.value}
          disabled={choice.disabledReason !== undefined}
          title={choice.disabledReason}
          onClick={() => onSelect(choice.value)}
          data-testid={`${testIdPrefix}-${choice.value}`}
        >
          {choice.label}
        </button>
      ))}
    </div>
  </div>
);

export default ChoiceGroup;
