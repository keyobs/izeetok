import styles from './GeometrySection.module.scss';
import type { ReactNode } from 'react';

interface GeometrySectionProps {
  title: string;
  description: ReactNode;
  testId: string;
  children: ReactNode;
}

const GeometrySection = ({ title, description, testId, children }: GeometrySectionProps) => (
  <section className={styles.section} data-testid={testId}>
    <h2>{title}</h2>
    <p className={styles.description}>{description}</p>
    {children}
  </section>
);

export default GeometrySection;
