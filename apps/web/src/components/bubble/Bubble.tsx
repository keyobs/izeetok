import styles from './Bubble.module.scss';
import shared from './shared.module.scss';

export type BubbleVariant = 'number' | 'star' | 'highlight';
// fluid: sized by the --bubble-size its container sets.
export type BubbleSize = 'small' | 'medium' | 'fluid';

interface BubbleProps {
  value: number;
  variant?: BubbleVariant;
  size?: BubbleSize;
}

const VARIANT_CLASSES: Record<BubbleVariant, string> = {
  number: styles.number,
  star: styles.star,
  highlight: styles.highlight,
};

const Bubble = ({ value, variant = 'number', size = 'medium' }: BubbleProps) => (
  <span className={`${shared.base} ${shared[size]} ${styles.bubble} ${VARIANT_CLASSES[variant]}`} data-testid="bubble">
    {value}
  </span>
);

export default Bubble;
