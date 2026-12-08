import styles from './LabSection.module.scss';
import type { ReactNode } from 'react';
import PlayButton from './PlayButton.tsx';

interface LabSectionProps {
  id: string;
  step: number;
  title: string;
  subtitle: string;
  badge?: ReactNode;
  onRun: () => void;
  isRunDisabled: boolean;
  testId: string;
  playTestId: string;
  className?: string;
  children: ReactNode;
}

const LabSection = ({
  id,
  step,
  title,
  subtitle,
  badge,
  onRun,
  isRunDisabled,
  testId,
  playTestId,
  className,
  children,
}: LabSectionProps) => (
  <section id={id} className={`${styles.section} ${className ?? ''}`} aria-labelledby={`${id}-title`} data-testid={testId}>
    <div className={styles.header}>
      <h2 id={`${id}-title`} className={styles.title}>
        <span className={styles.step}>{step}.</span> {title}
      </h2>
      <p className={styles.subtitle}>{subtitle}</p>
      {badge}
      <PlayButton onClick={onRun} disabled={isRunDisabled} testId={playTestId} />
    </div>
    {children}
  </section>
);

export default LabSection;
