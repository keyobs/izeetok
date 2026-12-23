import styles from './GridForm.module.scss';
import type { ReactNode } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridSchema } from '@izeetok/analysis/grid/Grid';
import { useGridInput } from './useGridInput.ts';
import GridInput from './GridInput.tsx';

interface GridFormProps {
  onSubmit: (grid: Grid) => void;
  submitLabel: string;
  // Replaces the visible label, which then names the button.
  submitIcon?: ReactNode;
  submitButtonTestId?: string;
  initialGrid?: Grid | null;
  // Paints fields in the "modified" state: those that differ from initialGrid
  // until it holds them ('changes'), or every entered value ('values').
  markModified?: 'changes' | 'values';
  renderStarsAction?: (grid: Grid | null) => ReactNode;
}

const GridForm = ({
  onSubmit,
  submitLabel,
  submitIcon,
  submitButtonTestId = 'evaluate-button',
  initialGrid = null,
  markModified,
  renderStarsAction,
}: GridFormProps) => {
  const {
    numberInputs,
    starInputs,
    numberValidities,
    starValidities,
    fadedNumberIndex,
    fadedStarIndex,
    error,
    numberFieldRefs,
    starFieldRefs,
    submitButtonRef,
    handleNumberChange,
    handleNumberFocus,
    handleNumberBlur,
    handleNumberClick,
    handleNumberKeyDown,
    handleStarChange,
    handleStarFocus,
    handleStarBlur,
    handleStarClick,
    handleStarKeyDown,
    handleSubmit,
    handleFormKeyDown,
  } = useGridInput({ onSubmit, initialGrid });
  // Order does not matter: the same values make the same grid.
  const gridKey = (numbers: readonly (number | string)[], stars: readonly (number | string)[]) => [numbers, stars]
    .map((values) => values.map(String).filter(Boolean).sort().join('-')).join(':');
  const isModified = gridKey(numberInputs, starInputs) !== (initialGrid ? gridKey(initialGrid.numbers, initialGrid.stars) : ':');
  // A field is changed when its value is not in initialGrid, wherever it sits.
  const fieldModified = (value: string, initialValues: readonly number[] | undefined) => {
    if (markModified === 'values') return value !== '';
    if (markModified !== 'changes') return false;
    return initialValues === undefined ? value !== '' : value === '' || !initialValues.includes(Number(value));
  };
  const parsed = renderStarsAction ? gridSchema.safeParse({ numbers: numberInputs.map(Number), stars: starInputs.map(Number) }) : null;

  return (
    <div className={styles.formWrapper}>
      <div className={styles.form} data-testid="grid-input-form" onKeyDown={handleFormKeyDown}>
        <fieldset>
          <legend>Numéros (1-50)</legend>
          {numberInputs.map((value, index) => (
            <GridInput
              key={`number-${index}`}
              ref={(element) => { numberFieldRefs.current[index] = element; }}
              value={value}
              validity={numberValidities[index]}
              faded={fadedNumberIndex === index}
              modified={fieldModified(value, initialGrid?.numbers)}
              variant="number"
              aria-label={`Numéro ${index + 1}`}
              data-testid={`number-input-${index}`}
              onChange={handleNumberChange(index)}
              onFocus={handleNumberFocus(index)}
              onBlur={handleNumberBlur(index)}
              onClick={handleNumberClick(index)}
              onMouseDown={handleNumberClick(index)}
              onKeyDown={handleNumberKeyDown(index)}
            />
          ))}
        </fieldset>
        <fieldset>
          <legend>Étoiles (1-12)</legend>
          {starInputs.map((value, index) => (
            <GridInput
              key={`star-${index}`}
              ref={(element) => { starFieldRefs.current[index] = element; }}
              value={value}
              validity={starValidities[index]}
              faded={fadedStarIndex === index}
              modified={fieldModified(value, initialGrid?.stars)}
              variant="star"
              aria-label={`Étoile ${index + 1}`}
              data-testid={`star-input-${index}`}
              onChange={handleStarChange(index)}
              onFocus={handleStarFocus(index)}
              onBlur={handleStarBlur(index)}
              onClick={handleStarClick(index)}
              onMouseDown={handleStarClick(index)}
              onKeyDown={handleStarKeyDown(index)}
            />
          ))}
        </fieldset>
        <div className={submitIcon ? `${styles.actions} ${styles.iconActions}` : styles.actions} data-testid="grid-form-actions">
          {renderStarsAction && <div className={styles.starsAction} onKeyDown={(event) => { if (event.key === 'Enter') event.stopPropagation(); }}>{renderStarsAction(parsed?.success ? parsed.data : null)}</div>}
          <button
            ref={submitButtonRef}
            type="button"
            onClick={handleSubmit}
            aria-label={submitIcon ? submitLabel : undefined}
            title={submitIcon ? submitLabel : undefined}
            data-modified={isModified}
            data-testid={submitButtonTestId}
          >
            {submitIcon ?? submitLabel}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className={styles.error} data-testid="grid-input-error">
          {error}
        </p>
      )}
    </div>
  );
};

export default GridForm;
