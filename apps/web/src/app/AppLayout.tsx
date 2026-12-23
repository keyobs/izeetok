import { useState } from 'react';
import { Outlet, useLocation, useNavigation } from 'react-router';
import ErrorBoundary from '../components/errorBoundary/ErrorBoundary.tsx';
import SummaryGrid from '../components/summaryGrid/SummaryGrid.tsx';
import { useEvaluatedGrid } from '../providers/EvaluatedGridContext.tsx';
import styles from './AppLayout.module.scss';
import { useAuth } from '../features/auth/AuthContext.ts';
import GeometrySkeleton from '../features/geometry/GeometrySkeleton.tsx';
import DiscoverySkeleton from '../features/discovery/DiscoverySkeleton.tsx';
import GridCollectionToggle from '../features/myGrids/GridCollectionToggle.tsx';
import NavBar from './navBar/NavBar.tsx';

// Pages that never read the evaluated grid, so the global grid form is hidden there.
const PATHS_WITHOUT_GRID_FORM = ['/login', '/account', '/mes-grilles', '/laboratory'];

const AppLayout = () => {
  const [navHeight, setNavHeight] = useState(0);
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const pendingPath = navigation.location?.pathname.replace(/\/$/, '');
  const { evaluatedGrid, setEvaluatedGrid } = useEvaluatedGrid();
  const { logoutReason } = useAuth();

  return (
    <div className={styles.layout}>
      <NavBar onHeightChange={setNavHeight} />
      {logoutReason === 'expired' && pathname !== '/login' && <p role="status" className={styles.sessionNotice}>Votre session a expiré. Connectez-vous pour continuer.</p>}
      {!PATHS_WITHOUT_GRID_FORM.includes(pathname) && <div className={styles.globalGridForm} style={{ top: navHeight }} data-testid="global-grid-form-wrapper">
        <SummaryGrid
          onSubmit={setEvaluatedGrid}
          submitLabel="Mettre à jour ma grille"
          actionsVariant="icons"
          submitButtonTestId="global-grid-submit"
          grid={evaluatedGrid}
          collapseThreshold={navHeight}
          renderStarsAction={(grid) => <GridCollectionToggle grid={grid} />}
        />
      </div>}
      <main className={styles.content} data-testid="app-content">
        <ErrorBoundary key={pathname}>
          {pendingPath?.endsWith('/geometry') ? <GeometrySkeleton showHeading />
            : pendingPath?.endsWith('/discovery') ? <DiscoverySkeleton showHeading /> : <Outlet />}
        </ErrorBoundary>
      </main>
      <footer className={styles.disclaimer} data-testid="non-predictive-disclaimer">
        Toutes les combinaisons EuroMillions valides ont la même probabilité théorique lors d'un
        tirage équitable. Cette application analyse des structures historiques et des hypothèses
        expérimentales ; elle ne prédit aucun tirage et ne garantit aucun gain.
      </footer>
    </div>
  );
};

export default AppLayout;
