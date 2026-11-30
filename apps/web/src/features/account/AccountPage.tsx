import { Navigate } from 'react-router';
import { useAccountPage } from './useAccountPage.ts';
import AccountScreen from './AccountScreen.tsx';

const AccountPage = () => {
  const model = useAccountPage();
  if (model.isLoading) return <p role="status">Vérification de votre session…</p>;
  if (!model.deleted && model.status === 'unavailable') return (
    <div role="status">
      <p>Vérification de la session impossible. Veuillez réessayer.</p>
      <button type="button" onClick={() => { void model.reloadUser(); }}>Réessayer</button>
    </div>
  );
  if (!model.user && !model.deleted && !model.passwordChanged && !model.emailChanged) return <Navigate to="/login" replace />;
  return <AccountScreen {...model} />;
};

export default AccountPage;
