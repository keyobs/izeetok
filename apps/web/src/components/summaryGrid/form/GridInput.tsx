import styles from './GridForm.module.scss';
import type { ComponentPropsWithRef } from 'react';
import type { FieldValidity } from './useGridInput.ts';

interface GridInputProps extends Omit<ComponentPropsWithRef<'input'>, 'size'> {
  validity: FieldValidity;
  faded: boolean;
  variant: 'number' | 'star';
}

const GridInput = ({ validity, faded, variant, ...props }: GridInputProps) => (
  <input
    {...props}
    className={[
      styles.numberInput,
      variant === 'star' ? styles.starInput : '',
      validity === 'valid' ? styles.inputValid : validity === 'invalid' ? styles.inputInvalid : '',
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
