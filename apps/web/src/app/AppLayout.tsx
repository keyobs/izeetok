import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { TbReplaceFilled } from 'react-icons/tb';
import ErrorBoundary from '../components/errorBoundary/ErrorBoundary.tsx';
import SummaryGrid from '../components/summaryGrid/SummaryGrid.tsx';
import { useEvaluatedGrid } from '../providers/EvaluatedGridContext.tsx';
import styles from './AppLayout.module.scss';
import AccountNavigation from '../features/auth/AccountNavigation.tsx';
import { useAuth } from '../features/auth/AuthContext.ts';
import GeometrySkeleton from '../features/geometry/GeometrySkeleton.tsx';
import DiscoverySkeleton from '../features/discovery/DiscoverySkeleton.tsx';
import GridCollectionToggle from '../features/myGrids/GridCollectionToggle.tsx';

const NAV_ITEMS = [
  { to: '/evaluation', label: 'Évaluation' },
  { to: '/geometry', label: 'Géométrie' },
  { to: '/laboratory', label: 'Laboratoire' },
  { to: '/discovery', label: 'Discovery' },
  { to: '/mes-grilles', label: 'Mes grilles' },
  { to: '/draws', label: 'Tirages' },
];

// Pages that never read the evaluated grid, so the global grid form is hidden there.
const PATHS_WITHOUT_GRID_FORM = ['/login', '/account', '/mes-grilles', '/laboratory'];

const AppLayout = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const [navHeight, setNavHeight] = useState(0);
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const pendingPath = navigation.location?.pathname.replace(/\/$/, '');
  const { evaluatedGrid, setEvaluatedGrid } = useEvaluatedGrid();
  const { logoutReason } = useAuth();

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => setNavHeight(nav.getBoundingClientRect().height);
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(nav);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;

    const closeIfOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', closeIfOutside);
    return () => document.removeEventListener('mousedown', closeIfOutside);
  }, [isMenuOpen]);

  return (
    <div className={styles.layout}>
      <nav className={styles.nav} ref={navRef}>
        <NavLink to="/" className={styles.brand} onClick={() => setIsMenuOpen(false)}>EUROMILLIONS Lab</NavLink>
        <button
          type="button"
          className={styles.navToggle}
          aria-expanded={isMenuOpen}
          aria-label={isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          onClick={() => setIsMenuOpen((previous) => !previous)}
          data-testid="nav-toggle-button"
        >
          <span className={styles.navToggleBar} />
          <span className={styles.navToggleBar} />
          <span className={styles.navToggleBar} />
        </button>
        <div
          className={isMenuOpen ? `${styles.navLinks} ${styles.navLinksOpen}` : styles.navLinks}
          data-testid="nav-links"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setIsMenuOpen(false)}
              className={({ isActive }) => (isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink)}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
        <AccountNavigation onNavigate={() => setIsMenuOpen(false)} />
      </nav>
      {logoutReason === 'expired' && pathname !== '/login' && <p role="status" className={styles.sessionNotice}>Votre session a expiré. Connectez-vous pour continuer.</p>}
      {!PATHS_WITHOUT_GRID_FORM.includes(pathname) && <div className={styles.globalGridForm} style={{ top: navHeight }} data-testid="global-grid-form-wrapper">
        <SummaryGrid
          onSubmit={setEvaluatedGrid}
          submitLabel="Mettre à jour ma grille"
          submitIcon={<TbReplaceFilled aria-hidden="true" />}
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
