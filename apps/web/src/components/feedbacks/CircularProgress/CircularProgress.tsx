import styles from './CircularProgress.module.scss';
import MuiCircularProgress from '@mui/material/CircularProgress';

interface CircularProgressProps {
  label: string;
  testId?: string;
}

// Covers its nearest positioned ancestor: the content underneath stays
// visible, dimmed, and can't be clicked until the overlay goes away.
const CircularProgress = ({ label, testId }: CircularProgressProps) => (
  <div className={styles.overlay} role="status" aria-label={label} data-testid={testId}>
    <MuiCircularProgress color="secondary" aria-hidden="true" />
  </div>
);

export default CircularProgress;
