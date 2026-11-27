import { createContext, useContext } from 'react';
import type { AuthClient, AuthState } from './authClient.ts';

export interface AuthContextValue extends AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  login: AuthClient['login'];
  register: AuthClient['register'];
  logout: AuthClient['logout'];
  reloadUser: AuthClient['reloadUser'];
  refreshSession: () => Promise<boolean>;
  apiFetch: AuthClient['apiFetch'];
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
};
