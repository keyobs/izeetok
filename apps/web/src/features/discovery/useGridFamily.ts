import { useMemo } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { classifyGridFamily } from './classifyGridFamily.ts';
import { useDiscovery } from './useDiscovery.ts';

export const useGridFamily = (grid: Grid | null) => {
  const { discovery, isLoading, isDrawsError } = useDiscovery(grid !== null);
  const family = useMemo(() =>
    grid && discovery && !isDrawsError ? classifyGridFamily(grid, discovery) : null,
  [grid, discovery, isDrawsError]);

  return { family, isFamilyLoading: isLoading && !isDrawsError };
};
