import styles from './GridForm.module.scss';
import type { ReactNode } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridSchema } from '@izeetok/analysis/grid/Grid';
import { useGridInput } from './useGridInput.ts';
import GridInput from './GridInput.tsx';

interface GridFormProps {
  onSubmit: (grid: Grid) => void;
  submitLabel: string;
  submitButtonTestId?: string;
  initialGrid?: Grid | null;
  renderStarsAction?: (grid: Grid | null) => ReactNode;
}

const GridForm = ({
  onSubmit,
  submitLabel,
  submitButtonTestId = 'evaluate-button',
  initialGrid = null,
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
        <fieldset className={renderStarsAction ? styles.starsFieldset : undefined}>
          <legend>Étoiles (1-12)</legend>
          {renderStarsAction && <div className={styles.starsAction} onKeyDown={(event) => { if (event.key === 'Enter') event.stopPropagation(); }}>{renderStarsAction(parsed?.success ? parsed.data : null)}</div>}
          {starInputs.map((value, index) => (
            <GridInput
              key={`star-${index}`}
              ref={(element) => { starFieldRefs.current[index] = element; }}
              value={value}
              validity={starValidities[index]}
              faded={fadedStarIndex === index}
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
        <button ref={submitButtonRef} type="button" onClick={handleSubmit} data-testid={submitButtonTestId}>
          {submitLabel}
        </button>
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
