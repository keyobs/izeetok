import styles from './GridFormActions.module.scss';
import Tooltip from '@mui/material/Tooltip';
import type { TooltipProps } from '@mui/material/Tooltip';
import { CiSquareCheck } from 'react-icons/ci';
import { GrRevert } from 'react-icons/gr';
import type { ComponentPropsWithRef, ReactNode, RefObject } from 'react';
import { TOOLTIP_SLOT_PROPS } from '../../feedbacks/tooltipSlotProps.ts';

interface GridFormActionsProps {
  // icons: revert, save and update as square icons; text: save and a labelled update.
  variant: 'icons' | 'text';
  submitLabel: string;
  submitButtonTestId: string;
  submitButtonRef: RefObject<HTMLButtonElement | null>;
  onSubmit: () => void;
  onRevert: () => void;
  // The fields differ from the grid the form started from.
  isModified: boolean;
  saveAction?: ReactNode;
}

interface IconActionProps extends Omit<ComponentPropsWithRef<'button'>, 'className'> {
  label: string;
  // Places the action in the grid of icons.
  area: string;
  // Away from the neighbouring action, which the tooltip would cover.
  placement: TooltipProps['placement'];
}

// The span keeps the tooltip working while the button is disabled.
const IconAction = ({ label, area, placement, children, ...button }: IconActionProps) => (
  <Tooltip title={label} placement={placement} describeChild arrow slotProps={TOOLTIP_SLOT_PROPS}>
    <span className={`${styles.slot} ${area}`}>
      <button type="button" className={styles.iconButton} aria-label={label} {...button}>{children}</button>
    </span>
  </Tooltip>
);

const GridFormActions = ({
  variant,
  submitLabel,
  submitButtonTestId,
  submitButtonRef,
  onSubmit,
  onRevert,
  isModified,
  saveAction,
}: GridFormActionsProps) => (
  // Enter activates the focused action, not the form's own submit.
  <div
    className={variant === 'icons' ? `${styles.actions} ${styles.icons}` : styles.actions}
    onKeyDown={(event) => { if (event.key === 'Enter') event.stopPropagation(); }}
    data-testid="grid-form-actions"
  >
    {variant === 'icons' ? (
      <>
        <IconAction
          label="Rétablir la grille"
          area={styles.revert}
          placement="top"
          onClick={() => { onRevert(); submitButtonRef.current?.focus(); }}
          disabled={!isModified}
          data-testid="grid-form-revert"
        >
          <GrRevert aria-hidden="true" />
        </IconAction>
        {saveAction && <div className={`${styles.slot} ${styles.save}`}>{saveAction}</div>}
        <IconAction
          ref={submitButtonRef}
          label={submitLabel}
          area={styles.update}
          placement="bottom"
          onClick={onSubmit}
          data-modified={isModified}
          data-testid={submitButtonTestId}
        >
          <CiSquareCheck aria-hidden="true" />
        </IconAction>
      </>
    ) : (
      <>
        {saveAction && <div className={styles.slot}>{saveAction}</div>}
        <button ref={submitButtonRef} type="button" onClick={onSubmit} data-testid={submitButtonTestId}>
          {submitLabel}
        </button>
      </>
    )}
  </div>
);

export default GridFormActions;
