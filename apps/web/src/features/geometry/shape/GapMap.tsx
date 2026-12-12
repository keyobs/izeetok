import styles from './GapMap.module.scss';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { VARIATION_LABELS } from '../../../analysis/variationLabels.ts';
import NumberChain from '../../../components/bubble/NumberChain.tsx';
import GeometrySection from '../shared/GeometrySection.tsx';

interface GapMapProps extends Pick<GeometryPageViewModel, 'source' | 'latestEntryDate' | 'referenceVariation'> {
  referenceGrid: Grid;
}

const GapMap = ({ referenceGrid, source, latestEntryDate, referenceVariation }: GapMapProps) => (
  <GeometrySection
    title="Carte des écarts"
    testId="gap-map"
    description={
      <>
        Les 5 numéros d'une grille, dans l'ordre croissant, reliés par l'écart (la distance) qui les
        sépare - une façon de visualiser sa "forme" plutôt que sa seule liste de numéros.
      </>
    }
  >
    <div className={styles.chainGroup}>
      <span className={styles.chainLabel}>
        Grille de référence
        {source === 'latest' && latestEntryDate ? ` (${latestEntryDate})` : ''}
      </span>
      <NumberChain numbers={referenceGrid.numbers} variant="highlight" />
    </div>

    {referenceVariation && (
      <div className={styles.chainGroup}>
        <span className={styles.chainLabel}>Variation proposée : {VARIATION_LABELS[referenceVariation.kind]}</span>
        <NumberChain numbers={referenceVariation.grid.numbers} variant="number" />
        <p className={styles.chainNote}>
          Comparez les deux formes : mêmes principes de calcul, écarts différents. Cette variation n'est
          pas présentée comme plus susceptible d'être tirée.
        </p>
      </div>
    )}
  </GeometrySection>
);

export default GapMap;
