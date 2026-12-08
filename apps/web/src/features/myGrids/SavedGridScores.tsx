import styles from './MyGridsPage.module.scss';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { useGridStatistics } from '../evaluation/useGridStatistics.ts';
import BubbleHelper from '../../components/feedbacks/BubbleHelper.tsx';
import ScoreMeter from '../../components/summaryGrid/metrics/ScoreMeter.tsx';

interface SavedGridScoresProps { grid: Grid }
const definitions = [
  { key: 'structure', label: 'Structure', description: 'Proximité structurelle avec les tirages historiques. Ce score ne mesure pas les chances de gagner.' },
  { key: 'originality', label: 'Originalité', description: 'Écart aux motifs estimés de choix humains. Ce score ne modifie pas la probabilité de tirage.' },
  { key: 'temporal', label: 'Temporalité', description: 'Comparaison aux différentes périodes historiques. Ce score n’annonce pas un prochain résultat.' },
  { key: 'confidence', label: 'Confiance', description: 'Cohérence du diagnostic structurel. Ce score n’est pas une confiance dans un gain futur.' },
] as const;
const SavedGridScores = ({ grid }: SavedGridScoresProps) => {
  const { scores, isHistoryLoading, isDrawsError, onRetryDraws } = useGridStatistics(grid);
  return (
    <div className={styles.scores} data-testid="saved-grid-scores" aria-busy={isHistoryLoading}>
      {isHistoryLoading ? <p role="status">Chargement des scores…</p> : isDrawsError ? <div role="status"><p>Scores indisponibles.</p><button type="button" onClick={onRetryDraws} data-testid="saved-grid-scores-retry">Réessayer</button></div>
        : scores ? definitions.map(({ key, label, description }) => (
          <BubbleHelper key={key} content={description} label={`${label} : ${scores[key].value} sur 100`} className={styles.score} testId={`saved-grid-score-${key}`}>
            <ScoreMeter value={scores[key].value} label={label} color={`var(--accent-${key})`} />
            <span className={styles.scoreLabel}>{label}</span>
          </BubbleHelper>
        )) : <p>Aucun historique disponible.</p>}
    </div>
  );
};
export default SavedGridScores;
