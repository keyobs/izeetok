import type { AuthContextValue } from '../features/auth/AuthContext.ts';
import type { AccountUser } from '../features/auth/authClient.ts';

export const accountFixture: AccountUser = {
  id: 'test-user-id', email: 'alice@example.test', name: 'Alice', isAdmin: false,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

export const anonymousAuth: AuthContextValue = {
  status: 'anonymous', user: null, session: null, isAuthenticated: false, isLoading: false,
  isRefreshing: false, isAuthenticating: false, isSigningOut: false,
  error: null, logoutError: null, logoutReason: null,
  login: async () => { throw new Error('Not used in this test'); },
  register: async () => { throw new Error('Not used in this test'); },
  logout: async () => true,
  reloadUser: async () => {},
  refreshSession: async () => false,
  apiFetch: async () => { throw new Error('Not used in this test'); },
};

export const sessionResponse = (user: AccountUser = accountFixture, accessEnd = Date.now() + 12 * 3_600_000, absoluteEnd = Date.now() + 30 * 86_400_000) =>
  new Response(JSON.stringify(user), { status: 200, headers: {
    'Content-Type': 'application/json',
    'X-Access-Expires-At': new Date(accessEnd).toISOString(),
    'X-Session-Expires-At': new Date(absoluteEnd).toISOString(),
    'X-Server-Time': new Date().toISOString(),
  } });
