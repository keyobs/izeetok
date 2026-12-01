import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDraws } from '../../hooks/useDraws.ts';
import type { DiscoveryConfig, DiscoveryResult } from './discoverStructure.ts';
import { runDiscovery } from './runDiscovery.ts';

const DISCOVERY_CONFIG: DiscoveryConfig = {
  kCandidates: [2, 3, 4, 5, 6, 7, 8],
  neighborCount: 10,
  bootstrapIterations: 20,
  seed: 42,
};

export interface ScatterPoint {
  x: number;
  y: number;
  drawId: string;
}

export interface DiscoveryPageViewModel {
  isLoading: boolean;
  isDrawsError: boolean;
  onRetryDraws: () => void;
  discovery: DiscoveryResult | null;
  scatterSeriesByCluster: [string, ScatterPoint[]][];
}

export const useDiscoveryPage = (): DiscoveryPageViewModel => {
  const { draws, preparedHistory, historyRevision, isLoading, isError: isDrawsError, refetch: onRetryDraws } = useDraws();

  const discoveryQuery = useQuery({
    queryKey: ['analysis', 'discovery', 'v1', historyRevision, DISCOVERY_CONFIG],
    queryFn: ({ signal }) => runDiscovery({
      draws,
      vectors: preparedHistory?.entries.map(({ descriptor }) => descriptor.features) ?? [],
      config: DISCOVERY_CONFIG,
    }, signal),
    enabled: draws.length > 0 && preparedHistory !== null,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
    networkMode: 'always',
  });
  const discovery = discoveryQuery.data ?? null;

  const scatterSeriesByCluster = useMemo((): [string, ScatterPoint[]][] => {
    if (!discovery) return [];
    const byCluster = new Map<string, ScatterPoint[]>();
    for (const embedding of discovery.embeddings) {
      const clusterId = embedding.clusterId ?? 'none';
      const points = byCluster.get(clusterId) ?? [];
      points.push({ x: embedding.coordinates.x, y: embedding.coordinates.y, drawId: embedding.drawId });
      byCluster.set(clusterId, points);
    }
    return [...byCluster.entries()].sort(([a], [b]) => Number(a) - Number(b));
  }, [discovery]);

  return {
    isLoading: isLoading || (draws.length > 0 && discoveryQuery.isPending),
    isDrawsError: isDrawsError || discoveryQuery.isError,
    onRetryDraws: () => {
      if (isDrawsError) onRetryDraws();
      else if (draws.length > 0) void discoveryQuery.refetch();
    },
    discovery,
    scatterSeriesByCluster,
  };
};
