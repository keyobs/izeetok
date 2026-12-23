import styles from './GridMetrics.module.scss';
import { RiFileCopyLine, RiSparklingLine } from 'react-icons/ri';
import BubbleHelper from '../../feedbacks/BubbleHelper.tsx';

interface GridHistoryStatProps {
  matchDate: string | null;
  earliestDrawDate: string | null;
}

const formatDate = (date: string): string => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC' }).format(new Date(date));

const GridHistoryStat = ({ matchDate, earliestDrawDate }: GridHistoryStatProps) => {
  const title = matchDate ? 'Déjà sortie' : 'Jamais sortie';
  const description = matchDate
    ? `Correspondance exacte le ${formatDate(matchDate)} : les cinq numéros et les deux étoiles, indépendamment de leur ordre.`
    : `Aucune correspondance exacte dans l’historique chargé${earliestDrawDate ? ` depuis le ${formatDate(earliestDrawDate)}` : ''}. Cela ne change pas la probabilité du prochain tirage.`;
  const Icon = matchDate ? RiFileCopyLine : RiSparklingLine;

  return (
    <div className={styles.stat} data-testid="grid-history-stat">
      <BubbleHelper content={description} label={title} className={`${styles.meter} ${styles.historyIcon} ${matchDate ? styles.historyFound : styles.historyNew}`}>
        <Icon aria-hidden="true" />
      </BubbleHelper>
      <BubbleHelper content={description} label={title} className={styles.statTitle}>{title}</BubbleHelper>
    </div>
  );
};

export default GridHistoryStat;
