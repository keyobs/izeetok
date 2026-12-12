import styles from './ReferenceBanner.module.scss';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { SOURCE_LABELS } from '../useGeometryPage.ts';
import Bubble from '../../../components/bubble/Bubble.tsx';

type ReferenceBannerProps = Pick<GeometryPageViewModel, 'referenceGrid' | 'source' | 'latestEntryDate'>;

const ReferenceBanner = ({ referenceGrid, source, latestEntryDate }: ReferenceBannerProps) => {
  if (!referenceGrid) {
    return source === 'custom' ? (
      <p className={styles.emptyCustomHint} data-testid="custom-grid-empty">
        Saisissez une grille ci-dessus pour l'analyser.
      </p>
    ) : null;
  }

  return (
    <div className={styles.referenceBanner} data-testid="reference-grid-banner">
      <div className={styles.referenceMeta}>
        <span className={styles.referenceLabel}>Grille de référence</span>
        <span>{source === 'latest' ? latestEntryDate : SOURCE_LABELS[source]}</span>
      </div>
      <div className={styles.referenceBubbles}>
        {referenceGrid.numbers.map((n) => (
          <Bubble key={n} value={n} variant="number" />
        ))}
        {referenceGrid.stars.map((s) => (
          <Bubble key={s} value={s} variant="star" />
        ))}
      </div>
    </div>
  );
};

export default ReferenceBanner;
