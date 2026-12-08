import styles from './MyGridsPage.module.scss';
import { useState } from 'react';
import { RiArrowDownSLine, RiEditLine, RiStarFill } from 'react-icons/ri';
import type { SavedGrid } from './savedGrids.ts';
import { useGridStatistics } from '../evaluation/useGridStatistics.ts';
import BubbleHelper from '../../components/feedbacks/BubbleHelper.tsx';
import ScoreMeter from '../../components/summaryGrid/metrics/ScoreMeter.tsx';

interface SavedGridItemProps { grid: SavedGrid; onEdit: () => void }
const scoreDefinitions = [
  { key: 'structure', title: 'Structure', description: 'Proximité structurelle avec les tirages historiques. Ce score ne mesure pas les chances de gagner.' },
  { key: 'originality', title: 'Originalité', description: 'Écart aux motifs estimés de choix humains. Ce score ne modifie pas la probabilité de tirage.' },
  { key: 'temporal', title: 'Temporalité', description: 'Comparaison aux différentes périodes historiques, sans annoncer un prochain résultat.' },
  { key: 'confidence', title: 'Confiance', description: 'Cohérence du diagnostic structurel, sans confiance dans un gain futur.' },
] as const;
const SavedGridItem = ({ grid, onEdit }: SavedGridItemProps) => {
  const [open, setOpen] = useState(false);
  const { scores, isHistoryLoading, isDrawsError, onRetryDraws } = useGridStatistics(grid);
  const title = grid.name || 'Grille sans titre';
  return (
    <li className={styles.item} data-testid="saved-grid-item">
      <div className={styles.meta}>
        <span className={styles.title} data-testid="saved-grid-title">{title}</span>
        <button type="button" className={styles.iconButton} onClick={onEdit} aria-label={`Modifier ${title}`} data-testid="saved-grid-edit"><RiEditLine aria-hidden="true" /></button>
        <time dateTime={grid.createdAt}>{new Date(grid.createdAt).toLocaleDateString('fr-FR')}</time>
        {grid.isFavorite && <span className={styles.badge} data-testid="saved-grid-favorite-badge"><RiStarFill aria-hidden="true" /> Favori</span>}
        {grid.isPlayed && <span className={styles.badge} data-testid="saved-grid-played-badge">Déjà joué</span>}
      </div>
      <div className={styles.itemRow}>
        <div className={styles.balls} aria-label={`Numéros ${grid.numbers.join(', ')} ; étoiles ${grid.stars.join(', ')}`} data-testid="saved-grid-numbers">
          {grid.numbers.map((number) => <span className={styles.ball} key={number}>{String(number).padStart(2, '0')}</span>)}
          <span className={styles.separator} aria-hidden="true" />
          {grid.stars.map((star) => <span className={`${styles.ball} ${styles.star}`} key={star}>{String(star).padStart(2, '0')}</span>)}
        </div>
        <div className={styles.scores}>
          {isHistoryLoading ? <p role="status">Chargement des scores…</p> : isDrawsError ? <div role="status"><p>Scores indisponibles.</p><button type="button" onClick={onRetryDraws} data-testid="saved-grid-scores-retry">Réessayer</button></div> : scores ? scoreDefinitions.map(({ key, title: label, description }) => (
            <BubbleHelper key={key} content={description} label={`${label} : ${scores[key].value} sur 100`} className={styles.score} testId={`saved-grid-score-${key}`}>
              <ScoreMeter value={scores[key].value} label={label} color={`var(--accent-${key})`} />
              <span>{label}</span>
            </BubbleHelper>
          )) : <p>Aucun historique disponible.</p>}
        </div>
        <button type="button" className={styles.iconButton} aria-label={`Détails de ${title}`} aria-expanded={open} aria-controls={`saved-detail-${grid.id}`} onClick={() => setOpen(!open)} data-testid="saved-grid-collapse"><RiArrowDownSLine aria-hidden="true" /></button>
      </div>
      <div id={`saved-detail-${grid.id}`} hidden={!open} className={styles.detail}>À venir</div>
    </li>
  );
};
export default SavedGridItem;
