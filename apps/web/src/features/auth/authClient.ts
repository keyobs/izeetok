export interface AccountUser {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
}

export interface Credentials { email: string; password: string }
export interface Registration extends Credentials { name?: string }

const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const accountQueryKey = ['account', 'current'] as const;

export class AuthenticationError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(status === 401 ? 'Adresse e-mail ou mot de passe incorrect.'
      : status === 409 ? 'Cette adresse e-mail est déjà utilisée. Connectez-vous avec votre compte.'
      : status === 429 ? 'Trop de tentatives. Patientez quelques instants avant de réessayer.'
      : 'La demande a échoué. Veuillez réessayer.');
    this.status = status;
  }
}

const request = (path: string, options: RequestInit = {}) => fetch(`${baseUrl}${path}`, {
  ...options, credentials: 'include', cache: 'no-store',
});

let refreshInFlight: Promise<boolean> | undefined;
const refreshSession = (signal?: AbortSignal) => {
  // A refresh token is single-use. Share one request across concurrent callers.
  refreshInFlight ??= request('/auth/refresh', { method: 'POST', signal })
    .then((response) => response.ok)
    .finally(() => { refreshInFlight = undefined; });
  return refreshInFlight;
};

export const getCurrentAccount = async (signal?: AbortSignal): Promise<AccountUser | null> => {
  let response = await request('/users/me', { signal });
  if (response.status === 401) {
    if (!await refreshSession(signal)) return null;
    response = await request('/users/me', { signal });
  }
  if (response.status === 401) return null;
  if (!response.ok) throw new AuthenticationError(response.status);
  return response.json() as Promise<AccountUser>;
};

export const authenticate = async (mode: 'login' | 'register', input: Credentials | Registration): Promise<AccountUser> => {
  const response = await request(`/auth/${mode}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  if (!response.ok) throw new AuthenticationError(response.status);
  return response.json() as Promise<AccountUser>;
};

export const signOut = async () => {
  const response = await request('/auth/logout', { method: 'POST' });
  if (!response.ok) throw new AuthenticationError(response.status);
};
