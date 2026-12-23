import styles from './GeometryPage.module.scss';
import type { GeometryPageViewModel } from './useGeometryPage.ts';
import DataLoadError from '@components/dataLoadError/DataLoadError.tsx';
import GridForm from '@components/summaryGrid/form/GridForm.tsx';
import GridCollectionToggle from '../myGrids/GridCollectionToggle.tsx';
import GeometryHeader from './header/GeometryHeader.tsx';
import GeometrySkeleton from './GeometrySkeleton.tsx';
import SumAmplitudeChart from './charts/SumAmplitudeChart.tsx';
import SumStdDevChart from './charts/SumStdDevChart.tsx';
import DecadeHistogram from './charts/DecadeHistogram.tsx';
import GridSituation from './situation/GridSituation.tsx';
import GapMap from './shape/GapMap.tsx';
import NearestNeighbors from './shape/NearestNeighbors.tsx';

const GeometryScreen = (viewModel: GeometryPageViewModel) => {
  const { isLoading, isDrawsError, onRetryDraws, hasEntries, source, customGrid, onCustomGridSubmit, referencePoint } = viewModel;
  const isReady = !isLoading && !isDrawsError;

  return (
    <div className={styles.page} data-testid="geometry-page">
      <GeometryHeader {...viewModel} />

      {source === 'custom' && (
        <GridForm
          onSubmit={onCustomGridSubmit}
          submitLabel="Analyser cette grille"
          submitButtonTestId="custom-grid-submit"
          // Kept in the "modified" colour, even once analysed: this grid is
          // not the reference grid of the band above.
          initialGrid={customGrid}
          markModified="values"
          renderStarsAction={(grid) => <GridCollectionToggle grid={grid} />}
        />
      )}

      {isDrawsError && <DataLoadError onRetry={onRetryDraws} message="Impossible de charger ou de calculer la géométrie." />}
      {isLoading && <GeometrySkeleton />}
      {isReady && !hasEntries && <p role="status" data-testid="geometry-empty">Aucun tirage disponible.</p>}
      
      {isReady && hasEntries && (
        <div className={styles.dashboard}>
          <section className={styles.block} aria-labelledby="geometry-charts">
            <h2 id="geometry-charts" className={styles.blockTitle}>Graphiques</h2>
            <SumAmplitudeChart {...viewModel} />
            <div className={styles.pair}>
              <SumStdDevChart {...viewModel} />
              <DecadeHistogram {...viewModel} />
            </div>
          </section>

          <section className={styles.block} aria-labelledby="geometry-grid">
            <h2 id="geometry-grid" className={styles.blockTitle}>Grille</h2>
            {referencePoint ? (
              <>
                <GridSituation {...viewModel} />
                <div className={styles.pair}>
                  <GapMap referencePoint={referencePoint} />
                  <NearestNeighbors {...viewModel} />
                </div>
              </>
            ) : (
              <p className={styles.emptyHint} data-testid="custom-grid-empty">
                Saisissez une grille ci-dessus pour l'analyser.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default GeometryScreen;
