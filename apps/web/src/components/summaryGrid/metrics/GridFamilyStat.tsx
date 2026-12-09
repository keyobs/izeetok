import styles from './GridMetrics.module.scss';
import type { Family } from '../../../features/discovery/discoverStructure.ts';
import { colorForCluster } from '../../../features/discovery/colorForCluster.ts';
import BubbleHelper from '../../feedbacks/BubbleHelper.tsx';

interface GridFamilyStatProps {
  family: Family | null;
  isLoading: boolean;
}

const GridFamilyStat = ({ family, isLoading }: GridFamilyStatProps) => {
  const title = family?.label ?? 'Famille';
  const description = family
    ? `${family.label} : ${family.description || 'Pas de trait dominant identifié'}. La grille est rattachée au centre de famille le plus proche dans l’espace de Découverte.`
    : isLoading ? 'Identification de la famille en cours…' : 'Famille indisponible : la structure de l’historique n’a pas pu être déterminée.';

  return (
    <div className={styles.stat} data-testid="grid-family-stat" aria-busy={isLoading}>
      <div
        className={`${styles.meter} ${styles.familyMeter}`}
        style={{ borderColor: family ? colorForCluster(String(family.clusterId)) : 'var(--border)' }}
      >
        <BubbleHelper content={description} label={title} className={styles.familyTrigger}>
          <span className={styles.value} aria-hidden="true">{family ? family.label.replace(/^Famille\s+/, '') : isLoading ? '…' : '—'}</span>
        </BubbleHelper>
      </div>
      <BubbleHelper content={description} label={title} className={styles.statTitle}>{title}</BubbleHelper>
    </div>
  );
};

export default GridFamilyStat;
