import { useQuery } from '@tanstack/react-query';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { PreparedHistory } from '@izeetok/analysis/draw/prepareHistory';
import { loadOfficialHistory } from '../data/analysisApi.ts';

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
    queryFn: ({ signal }) => loadOfficialHistory(signal),
    // Imported official results can change while the application is open.
    staleTime: 60 * 1000,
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
