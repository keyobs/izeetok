import styles from './BubbleHelper.module.scss';
import { useState } from 'react';
import type { ReactNode } from 'react';
import Tooltip from '@mui/material/Tooltip';
import { RiQuestionLine } from 'react-icons/ri';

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
      slotProps={{
        tooltip: { sx: {
          bgcolor: 'var(--surface-raised)', color: 'var(--text)',
          border: '1px solid var(--border-strong)', maxWidth: 360,
          fontFamily: 'inherit', fontSize: '0.8125rem', lineHeight: 1.6, padding: '12px 16px',
        } },
        arrow: { sx: { color: 'var(--surface-raised)' } },
      }}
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
