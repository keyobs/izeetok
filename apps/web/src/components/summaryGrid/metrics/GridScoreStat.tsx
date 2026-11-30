import styles from './GridMetrics.module.scss';
import BubbleHelper from '../../feedbacks/BubbleHelper.tsx';
import ScoreMeter from './ScoreMeter.tsx';

interface GridScoreStatProps {
  value: number;
  title: string;
  description: string;
  color: string;
  testId: string;
}

const GridScoreStat = ({ value, title, description, color, testId }: GridScoreStatProps) => (
  <div className={styles.stat} data-testid={testId}>
    <ScoreMeter value={value} label={title} color={color} />
    <BubbleHelper content={description} label={title} className={styles.statTitle}>
      {title}
    </BubbleHelper>
  </div>
);

export default GridScoreStat;
