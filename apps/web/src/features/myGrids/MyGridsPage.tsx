import { Navigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.ts';
import { useMyGridsPage } from './useMyGridsPage.ts';
import MyGridsScreen from './MyGridsScreen.tsx';

const MyGridsWorkspace = () => {
  const model = useMyGridsPage();
  return <MyGridsScreen {...model} />;
};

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

  // A different account must never inherit an unsaved draft.
  return <MyGridsWorkspace key={user.id} />;
};

export default MyGridsPage;
