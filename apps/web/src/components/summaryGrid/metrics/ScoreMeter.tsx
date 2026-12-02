import styles from './GridMetrics.module.scss';
import { useEffect, useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';

interface ScoreMeterProps {
  value: number;
  label: string;
  color: string;
}

const ScoreMeter = ({ value, label, color }: ScoreMeterProps) => {
  const [animatedValue, setAnimatedValue] = useState(0);
  const score = Math.min(100, Math.max(0, value));

  useEffect(() => {
    // Leave one painted frame at zero so newly mounted meters animate too.
    let nextFrame = 0;
    const frame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() => setAnimatedValue(score));
    });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(nextFrame); };
  }, [score]);

  return (
    <div className={styles.meter} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={score}>
      <CircularProgress
        variant="determinate"
        value={animatedValue}
        size="100%"
        thickness={3}
        enableTrackSlot
        aria-hidden="true"
        role="presentation"
        sx={{
          color,
          '& .MuiCircularProgress-circle': { strokeLinecap: 'round', transition: 'stroke-dashoffset 650ms ease' },
          '& .MuiCircularProgress-track': { color: 'var(--border)', opacity: 1 },
          '@media (prefers-reduced-motion: reduce)': { '& .MuiCircularProgress-circle': { transition: 'none' } },
        }}
      />
      <span className={styles.value} aria-hidden="true">{score}</span>
    </div>
  );
};

export default ScoreMeter;
