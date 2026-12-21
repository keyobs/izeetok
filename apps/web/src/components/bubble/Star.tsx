import styles from './Star.module.scss';
import shared from './shared.module.scss';
import type { BubbleSize } from './Bubble.tsx';

interface StarProps {
  value: number;
  size?: BubbleSize;
}

const STAR_POINTS =
  '20,1 28.23,10.27 39.59,15.23 33.31,25.93 32.11,38.27 20,35.6 7.89,38.27 6.69,25.93 0.41,15.23 11.77,10.27';

const Star = ({ value, size = 'medium' }: StarProps) => (
  <span
    className={`${shared.base} ${shared[size]} ${styles.star}`}
    role="img"
    aria-label={`Étoile ${value}`}
    data-testid="star"
  >
    <svg className={styles.shape} viewBox="0 0 40 40" aria-hidden="true">
      <polygon points={STAR_POINTS} />
    </svg>
    <span className={styles.value}>{value}</span>
  </span>
);

export default Star;
