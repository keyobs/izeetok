import { useQuery } from '@tanstack/react-query';
import type { Draw } from '../analysis/draw/Draw.ts';
import type { PreparedHistory } from '../analysis/draw/prepareHistory.ts';
import { createDrawDataset } from '../data/createDrawDataset.ts';
import { drawRepository } from '../data/drawRepositoryInstance.ts';

const EMPTY_DRAWS: Draw[] = [];

export interface UseDrawsResult {
  draws: Draw[];
  historyRevision: string | null;
  preparedHistory: PreparedHistory | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

export const useDraws = (): UseDrawsResult => {
  const query = useQuery({
    queryKey: ['draws', 'all'],
    queryFn: async () => createDrawDataset(await drawRepository.getAll()),
    // The committed CSV stays unchanged for the lifetime of this page load.
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
  });

  return {
    draws: query.data?.draws ?? EMPTY_DRAWS,
    historyRevision: query.data?.revision ?? null,
    preparedHistory: query.data?.prepared ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
};
