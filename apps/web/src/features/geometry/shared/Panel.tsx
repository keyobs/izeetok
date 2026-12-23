import styles from './Panel.module.scss';
import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  hint?: string;
  action?: ReactNode;
  testId: string;
  children: ReactNode;
}

const Panel = ({ title, hint, action, testId, children }: PanelProps) => (
  <article className={styles.panel} data-testid={testId}>
    <div className={styles.heading}>
      <h3>{title}</h3>
      {hint && <span className={styles.hint}>{hint}</span>}
      {action}
    </div>
    {children}
  </article>
);

export default Panel;
