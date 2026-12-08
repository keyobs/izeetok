import styles from './MyGridsPage.module.scss';
import { Navigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.ts';

const MyGridsPage = () => {
  const { user, isLoading, status, reloadUser } = useAuth();

  if (isLoading) return <p role="status">Vérification de votre session…</p>;
  if (status === 'unavailable') return (
    <div role="status">
      <p>Vérification de la session impossible. Veuillez réessayer.</p>
      <button type="button" data-testid="my-grids-session-retry" onClick={() => { void reloadUser(); }}>Réessayer</button>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;

  return (
    <section className={styles.page} aria-labelledby="my-grids-heading" data-testid="my-grids-page">
      <h1 id="my-grids-heading">Mes grilles</h1>
      <p>Votre espace personnel dédié à vos grilles EuroMillions.</p>
      <p>La gestion de vos grilles sera disponible prochainement.</p>
    </section>
  );
};

export default MyGridsPage;
