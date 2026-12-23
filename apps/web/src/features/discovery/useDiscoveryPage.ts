import { useMemo } from 'react';
import type { DiscoveryResult } from './discoverStructure.ts';
import { useDiscovery } from './useDiscovery.ts';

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
  const { discovery, isLoading, isDrawsError, onRetryDraws } = useDiscovery();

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

  return { isLoading, isDrawsError, onRetryDraws, discovery, scatterSeriesByCluster };
};
