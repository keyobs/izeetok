import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthClient } from './authClient.ts';
import { AuthContext } from './AuthContext.ts';

const AuthProvider = ({ children, client: suppliedClient }: { children: ReactNode; client?: AuthClient }) => {
  const queryClient = useQueryClient();
  const [client] = useState(() => suppliedClient ?? new AuthClient({
    onClearSession: () => {
      void queryClient.cancelQueries();
      queryClient.clear();
    },
  }));
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  useEffect(() => {
    let active = true;
    let started = false;
    // Let StrictMode finish its synchronous setup/cleanup cycle before sending a request.
    queueMicrotask(() => {
      if (!active) return;
      started = true;
      client.start();
    });
    return () => {
      active = false;
      if (started) client.stop();
    };
  }, [client]);
  const value = useMemo(() => ({
    ...state,
    isAuthenticated: state.status === 'authenticated',
    isLoading: state.status === 'loading',
    login: client.login, register: client.register, logout: client.logout,
    reloadUser: client.reloadUser, refreshSession: () => client.refreshSession(), apiFetch: client.apiFetch,
  }), [client, state]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
