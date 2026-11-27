import { NavLink } from 'react-router';
import { useAuth } from './AuthContext.ts';
import styles from './AccountNavigation.module.scss';

const AccountNavigation = ({ onNavigate }: { onNavigate: () => void }) => {
  const { user, isLoading, isSigningOut, logout, logoutError } = useAuth();
  return (
    <div className={styles.account}>
      {isLoading || isSigningOut
        ? <button type="button" disabled aria-busy="true">{isSigningOut ? 'Déconnexion…' : 'Vérification…'}</button>
        : user
        ? <button type="button" onClick={() => { void logout(); }}>
          Se déconnecter
        </button>
        : <NavLink to="/login" onClick={onNavigate} className={({ isActive }) => isActive ? styles.active : undefined}>Se connecter</NavLink>}
      {logoutError && <span role="alert" className={styles.error}>{logoutError} <button type="button" onClick={() => { void logout(); }}>Réessayer</button></span>}
    </div>
  );
};

export default AccountNavigation;
