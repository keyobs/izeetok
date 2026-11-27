import { useQuery } from '@tanstack/react-query';
import { accountQueryKey, getCurrentAccount } from './authClient.ts';

export const useAccount = () => useQuery({
  queryKey: accountQueryKey,
  queryFn: ({ signal }) => getCurrentAccount(signal),
  retry: false,
  staleTime: 30_000,
  refetchOnWindowFocus: false,
});
