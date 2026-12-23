import styles from './BubbleHelper.module.scss';
import { useState } from 'react';
import type { ReactNode } from 'react';
import Tooltip from '@mui/material/Tooltip';
import { RiQuestionLine } from 'react-icons/ri';
import { TOOLTIP_SLOT_PROPS } from './tooltipSlotProps.ts';

interface BubbleHelperProps {
  content: ReactNode;
  label: string;
  children?: ReactNode;
  className?: string;
  testId?: string;
}

const BubbleHelper = ({ content, label, children, className, testId }: BubbleHelperProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip
      title={content}
      describeChild
      arrow
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      slotProps={TOOLTIP_SLOT_PROPS}
    >
      <button
        type="button"
        className={`${styles.trigger} ${className ?? ''}`}
        aria-label={label}
        onClick={() => setOpen(true)}
        data-testid={testId}
      >
        {children ?? <RiQuestionLine aria-hidden="true" />}
      </button>
    </Tooltip>
  );
};

export default BubbleHelper;
