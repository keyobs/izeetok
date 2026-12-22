import styles from './GridForm.module.scss';
import type { ComponentPropsWithRef } from 'react';
import type { FieldValidity } from './useGridInput.ts';

interface GridInputProps extends Omit<ComponentPropsWithRef<'input'>, 'size'> {
  validity: FieldValidity;
  faded: boolean;
  modified?: boolean;
  variant: 'number' | 'star';
}

const GridInput = ({ validity, faded, modified = false, variant, ...props }: GridInputProps) => (
  <input
    {...props}
    className={[
      styles.numberInput,
      variant === 'star' ? styles.starInput : '',
      // An invalid value is the first thing to fix; a changed one comes next.
      validity === 'invalid' ? styles.inputInvalid : modified ? styles.inputModified : validity === 'valid' ? styles.inputValid : '',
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

export default GridInput;
