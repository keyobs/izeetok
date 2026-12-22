import styles from './GridMetrics.module.scss';
import { useId } from 'react';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { EvaluationScores } from '@izeetok/analysis/scoring/evaluateGrid';
import type { Family } from '../../../features/discovery/discoverStructure.ts';
import BubbleHelper from '../../feedbacks/BubbleHelper.tsx';
import GridHistoryStat from './GridHistoryStat.tsx';
import GridScoreStat from './GridScoreStat.tsx';
import GridFamilyStat from './GridFamilyStat.tsx';

interface GridMetricsProps {
  isCompact?: boolean;
  gridKey: string;
  hasGrid: boolean;
  scores: EvaluationScores | null;
  family: Family | null;
  isFamilyLoading: boolean;
  exactMatch: Draw | null;
  earliestDrawDate: string | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

const SCORE_DEFINITIONS = [
  { key: 'structure', title: 'Structure historique', description: 'Ressemblance de la somme, des écarts et de la répartition des numéros avec les tirages historiques. Ce score ne mesure pas les chances de gagner.' },
  { key: 'originality', title: 'Originalité estimée', description: 'Écart aux motifs associés aux choix humains : dates, suites et numéros ronds. Ce score heuristique ne mesure pas les choix réels des joueurs et ne modifie pas la probabilité de tirage.' },
  { key: 'temporal', title: 'Temporalité', description: 'Compare la grille aux tirages de plusieurs périodes, d’un an à l’historique complet. Ce score n’annonce pas un prochain résultat.' },
  { key: 'confidence', title: 'Confiance', description: 'Cohérence du diagnostic structurel, fondée sur la dispersion des distances aux tirages voisins. Ce score n’est pas une confiance dans un gain futur.' },
] as const;

const GridMetrics = ({ isCompact = false, gridKey, hasGrid, scores, family, isFamilyLoading, exactMatch, earliestDrawDate, isLoading, isError, onRetry }: GridMetricsProps) => {
  const headingId = useId();
  const available = hasGrid && scores !== null && !isLoading && !isError;

  return (
    <section className={isCompact ? `${styles.metrics} ${styles.compact}` : styles.metrics} aria-labelledby={headingId} aria-busy={isLoading} data-testid="grid-metrics">
      <div className={styles.heading}>
        <h2 id={headingId}>Statistiques de la grille</h2>
        <BubbleHelper
          label="Comment lire ces stats ?"
          testId="grid-metrics-help"
          content={<>
            <strong>Comment lire ces stats ?</strong>
            <p>Les quatre scores décrivent une structure, des motifs de choix et la cohérence du diagnostic. Un score sur 100 n’est ni une probabilité ni un objectif à atteindre.</p>
            <p>Une correspondance exacte compare les cinq numéros et les deux étoiles, indépendamment de leur ordre. L’absence de correspondance concerne uniquement l’historique chargé.</p>
            <p>Toutes les grilles valides ont la même probabilité théorique. Ces statistiques ne prédisent aucun tirage.</p>
          </>}
        />
      </div>
      {!hasGrid ? <p className={styles.notice} role="status">Validez une grille pour afficher ses statistiques.</p>
        : isLoading ? <p className={styles.notice} role="status">Chargement de l’historique…</p>
        : isError ? <div className={styles.notice} role="alert">
          <span>Statistiques indisponibles : impossible de charger l’historique.</span>
          <button type="button" onClick={onRetry} data-testid="grid-metrics-retry">Réessayer</button>
        </div>
        : !scores ? <p className={styles.notice} role="status">Aucun tirage disponible dans l’historique.</p>
        : null}
      {available && <div className={styles.stats}>
        <GridHistoryStat matchDate={exactMatch?.date ?? null} earliestDrawDate={earliestDrawDate} />
        <GridFamilyStat family={family} isLoading={isFamilyLoading} />
        {SCORE_DEFINITIONS.map(({ key, title, description }) => (
          <GridScoreStat
            key={`${gridKey}:${key}`}
            value={scores[key].value}
            title={title}
            description={description}
            color={`var(--accent-${key})`}
            testId={`grid-score-${key}`}
          />
        ))}
      </div>}
    </section>
  );
};

export default GridMetrics;
