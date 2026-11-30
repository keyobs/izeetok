import { useQuery } from '@tanstack/react-query';
import type { Draw } from '../analysis/draw/Draw.ts';
import { drawRepository } from '../data/drawRepositoryInstance.ts';

const EMPTY_DRAWS: Draw[] = [];

export interface UseDrawsResult {
  draws: Draw[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

export const useDraws = (): UseDrawsResult => {
  const query = useQuery({
    queryKey: ['draws', 'all'],
    queryFn: () => drawRepository.getAll(),
    // The committed CSV stays unchanged for the lifetime of this page load.
    staleTime: Infinity,
  });

  return {
    draws: query.data ?? EMPTY_DRAWS,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
};
