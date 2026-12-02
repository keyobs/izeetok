import { NavLink } from 'react-router';
import { RiAccountBoxFill } from 'react-icons/ri';
import { useAuth } from './AuthContext.ts';
import styles from './AccountNavigation.module.scss';

interface AccountNavigationProps { onNavigate: () => void }

const AccountNavigation = ({ onNavigate }: AccountNavigationProps) => {
  const { user, isLoading, isSigningOut, logout, logoutError } = useAuth();
  return (
    <div className={styles.account}>
      {isLoading || isSigningOut
        ? <button type="button" disabled aria-busy="true">{isSigningOut ? 'Déconnexion…' : 'Vérification…'}</button>
        : user
        ? <NavLink to="/account" aria-label="Mon compte" title="Mon compte" data-testid="account-link"
          onClick={onNavigate} className={({ isActive }) => isActive ? styles.active : undefined}>
          <RiAccountBoxFill size={24} aria-hidden="true" focusable="false" />
        </NavLink>
        : <NavLink to="/login" onClick={onNavigate} className={({ isActive }) => isActive ? styles.active : undefined}>Se connecter</NavLink>}
      {logoutError && <span role="alert" className={styles.error}>{logoutError} <button type="button" onClick={() => { void logout(); }}>Réessayer</button></span>}
    </div>
  );
};

export default AccountNavigation;
