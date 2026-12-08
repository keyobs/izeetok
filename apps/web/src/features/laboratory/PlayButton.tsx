import styles from './PlayButton.module.scss';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';

interface PlayButtonProps {
  onClick: () => void;
  disabled: boolean;
  testId: string;
}

// Icon-only at rest; the label slides in on hover/focus.
const PlayButton = ({ onClick, disabled, testId }: PlayButtonProps) => (
  <button
    type="button"
    className={styles.play}
    onClick={onClick}
    disabled={disabled}
    aria-label="Lancer le test"
    data-testid={testId}
  >
    <PlayArrowRounded aria-hidden="true" fontSize="small" />
    <span className={styles.label} aria-hidden="true">
      Lancer le test
    </span>
  </button>
);

export default PlayButton;
