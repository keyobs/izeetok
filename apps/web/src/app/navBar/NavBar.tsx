import styles from './NavBar.module.scss';
import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import AccountNavigation from '../../features/auth/AccountNavigation.tsx';

const NAV_ITEMS = [
  { to: '/evaluation', label: 'Évaluation' },
  { to: '/geometry', label: 'Géométrie' },
  { to: '/laboratory', label: 'Laboratoire' },
  { to: '/discovery', label: 'Discovery' },
  { to: '/mes-grilles', label: 'Mes grilles' },
  { to: '/draws', label: 'Tirages' },
];

interface NavBarProps {
  // The sticky grid form below sits right under the bar, whatever its height.
  onHeightChange: (height: number) => void;
}

const NavBar = ({ onHeightChange }: NavBarProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => onHeightChange(nav.getBoundingClientRect().height);
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(nav);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [onHeightChange]);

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
  );
};

export default NavBar;
