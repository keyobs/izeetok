import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NavLink } from 'react-router';
import { accountQueryKey, signOut } from './authClient.ts';
import { useAccount } from './useAccount.ts';
import styles from './AccountNavigation.module.scss';

const AccountNavigation = ({ onNavigate }: { onNavigate: () => void }) => {
  const { data: account } = useAccount();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: signOut,
    onMutate: () => queryClient.cancelQueries({ queryKey: accountQueryKey }),
    onSuccess: () => { queryClient.setQueryData(accountQueryKey, null); },
    retry: false,
  });
  return (
    <div className={styles.account}>
      {account
        ? <button type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>
          {logout.isPending ? 'Déconnexion…' : 'Se déconnecter'}
        </button>
        : <NavLink to="/login" onClick={onNavigate} className={({ isActive }) => isActive ? styles.active : undefined}>Se connecter</NavLink>}
      {logout.isError && <span role="alert" className={styles.error}>Déconnexion impossible. Réessayez.</span>}
    </div>
  );
};

export default AccountNavigation;
