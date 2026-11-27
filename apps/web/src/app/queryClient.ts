import { QueryClient } from '@tanstack/react-query';
import { AuthenticationError, SessionChangedError, SessionExpiredError } from '../features/auth/authClient.ts';

export const queryClient = new QueryClient({ defaultOptions: {
  queries: {
    retry: (attempt, error) => !(error instanceof SessionExpiredError || error instanceof SessionChangedError
      || (error instanceof AuthenticationError && error.status === 401)) && attempt < 3,
  },
  mutations: { retry: false },
} });
