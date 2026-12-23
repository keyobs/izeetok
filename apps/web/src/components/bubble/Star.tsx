import styles from './Star.module.scss';
import shared from './shared.module.scss';
import type { ReactNode } from 'react';
import type { BubbleSize } from './Bubble.tsx';

type StarProps = {
  size?: BubbleSize;
  className?: string;
} & (
  | { value: number; children?: never }
  // A field drawn as a star (e.g. GridForm's star inputs) names itself.
  | { children: ReactNode; value?: never }
);

const STAR_POINTS =
  '20,1 28.23,10.27 39.59,15.23 33.31,25.93 32.11,38.27 20,35.6 7.89,38.27 6.69,25.93 0.41,15.23 11.77,10.27';

const Star = ({ value, size = 'medium', className, children }: StarProps) => {
  const isValue = children === undefined;
  return (
    <span
      className={`${shared.base} ${shared[size]} ${styles.star} ${className ?? ''}`}
      role={isValue ? 'img' : undefined}
      aria-label={isValue ? `Étoile ${value}` : undefined}
      data-testid={isValue ? 'star' : undefined}
    >
      <svg className={styles.shape} viewBox="0 0 40 40" aria-hidden="true">
        <polygon points={STAR_POINTS} />
      </svg>
      {isValue ? <span className={styles.value}>{value}</span> : children}
    </span>
  );
};

export default Star;
