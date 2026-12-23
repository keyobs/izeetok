import styles from './GridForm.module.scss';
import type { ComponentPropsWithRef } from 'react';
import type { FieldValidity } from './useGridInput.ts';
import Star from '../../bubble/Star.tsx';

interface GridInputProps extends Omit<ComponentPropsWithRef<'input'>, 'size'> {
  validity: FieldValidity;
  faded: boolean;
  modified?: boolean;
  variant: 'number' | 'star';
}

// An invalid value is the first thing to fix; a changed one comes next.
const stateOf = (validity: FieldValidity, modified: boolean) =>
  validity === 'invalid' ? 'invalid' : modified ? 'modified' : validity === 'valid' ? 'valid' : null;

const STATE_CLASSES = { valid: styles.inputValid, invalid: styles.inputInvalid, modified: styles.inputModified };

const GridInput = ({ validity, faded, modified = false, variant, ...props }: GridInputProps) => {
  const state = stateOf(validity, modified);
  const stateClass = state ? STATE_CLASSES[state] : '';
  const input = (
    <input
      {...props}
      className={[
        variant === 'star' ? styles.starInput : `${styles.numberInput} ${stateClass}`,
        faded ? styles.inputFaded : '',
      ].filter(Boolean).join(' ')}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={2}
      autoComplete="off"
      aria-invalid={validity === 'invalid'}
    />
  );

  // The star carries the state; the field inside it stays transparent.
  return variant === 'star' ? <Star size="fluid" className={`${styles.starField} ${stateClass}`}>{input}</Star> : input;
};

export default GridInput;
