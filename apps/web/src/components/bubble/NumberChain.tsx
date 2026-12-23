import type { BubbleVariant } from './Bubble.tsx';
import Bubble from './Bubble.tsx';
import styles from './NumberChain.module.scss';

interface NumberChainProps {
  numbers: readonly number[];
  variant?: BubbleVariant;
}

/** Numbers as Bubbles linked by lines labelled with, and stretched by, the gap between them. */
const NumberChain = ({ numbers, variant = 'number' }: NumberChainProps) => (
  <div className={styles.chain}>
    {numbers.flatMap((value, index) => {
      const gap = index > 0 ? value - numbers[index - 1] : null;
      return [
        gap !== null && (
          <span key={`gap-${value}`} className={styles.gap} style={{ flexGrow: gap }} data-testid="number-gap">
            +{gap}
          </span>
        ),
        <Bubble key={value} value={value} variant={variant} />,
      ];
    })}
  </div>
);

export default NumberChain;
