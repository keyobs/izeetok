import { useQuery } from '@tanstack/react-query';
import type { DiscoveryConfig } from './discoverStructure.ts';
import { useDraws } from '../../hooks/useDraws.ts';
import { runDiscovery } from './runDiscovery.ts';

const DISCOVERY_CONFIG: DiscoveryConfig = {
  kCandidates: [2, 3, 4, 5, 6, 7, 8],
  neighborCount: 10,
  bootstrapIterations: 20,
  seed: 42,
};

export const useDiscovery = (enabled = true) => {
  const { draws, preparedHistory, historyRevision, isLoading, isError: isDrawsError, refetch: onRetryDraws } = useDraws();

  const discoveryQuery = useQuery({
    queryKey: ['analysis', 'discovery', 'v1', historyRevision, DISCOVERY_CONFIG],
    queryFn: ({ signal }) => runDiscovery({
      draws,
      vectors: preparedHistory?.entries.map(({ descriptor }) => descriptor.features) ?? [],
      config: DISCOVERY_CONFIG,
    }, signal),
    enabled: enabled && draws.length > 0 && preparedHistory !== null,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
    networkMode: 'always',
  });
  const discovery = discoveryQuery.data ?? null;

  return {
    isLoading: isLoading || (enabled && draws.length > 0 && discoveryQuery.isPending),
    isDrawsError: isDrawsError || discoveryQuery.isError,
    onRetryDraws: () => {
      if (isDrawsError) onRetryDraws();
      else if (draws.length > 0) void discoveryQuery.refetch();
    },
    discovery,
  };
};
