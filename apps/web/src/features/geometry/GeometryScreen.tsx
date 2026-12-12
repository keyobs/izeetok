import styles from './GeometryPage.module.scss';
import type { GeometryPageViewModel } from './useGeometryPage.ts';
import DataLoadError from '../../components/dataLoadError/DataLoadError.tsx';
import GeometrySkeleton from './GeometrySkeleton.tsx';
import ReferenceSourceSelector from './reference/ReferenceSourceSelector.tsx';
import ReferenceBanner from './reference/ReferenceBanner.tsx';
import SumAmplitudeChart from './charts/SumAmplitudeChart.tsx';
import SumStdDevChart from './charts/SumStdDevChart.tsx';
import DecadeHistogram from './charts/DecadeHistogram.tsx';
import GapMap from './shape/GapMap.tsx';
import NearestNeighbors from './shape/NearestNeighbors.tsx';

// Page frame: picks the reference grid, then places it among the historical
// draws through the chart and shape sections.
const GeometryScreen = (viewModel: GeometryPageViewModel) => {
  const { isLoading, isDrawsError, onRetryDraws, hasEntries, referenceGrid } = viewModel;
  const isReady = !isLoading && !isDrawsError;

  return (
    <div className={styles.page}>
      <h1>Géométrie</h1>
      <p className={styles.intro}>
        Cette page situe une grille - le dernier tirage, votre grille évaluée sur /evaluation, ou une
        saisie libre - au sein de l'historique complet des tirages, à travers plusieurs mesures
        géométriques (somme, amplitude, écart-type, répartition par dizaines, écarts entre numéros).
        Elle ne prédit rien : toutes les grilles ont la même probabilité théorique de sortir - elle
        sert seulement à comparer une forme à des formes déjà observées.
      </p>

      {isDrawsError && <DataLoadError onRetry={onRetryDraws} message="Impossible de charger ou de calculer la géométrie." />}

      <ReferenceSourceSelector {...viewModel} />
      <ReferenceBanner {...viewModel} />

      {isLoading && <GeometrySkeleton />}
      {isReady && !hasEntries && <p role="status" data-testid="geometry-empty">Aucun tirage disponible.</p>}
      {isReady && hasEntries && (
        <>
          <SumAmplitudeChart {...viewModel} />
          <SumStdDevChart {...viewModel} />
          <DecadeHistogram {...viewModel} />
          {referenceGrid && (
            <>
              <GapMap {...viewModel} referenceGrid={referenceGrid} />
              <NearestNeighbors {...viewModel} />
            </>
          )}
        </>
      )}
    </div>
  );
};

export default GeometryScreen;
