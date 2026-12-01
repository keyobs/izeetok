import type { Grid } from './Grid.ts';

export const gridKey = (grid: Grid | null): string | null => grid
  ? `${[...grid.numbers].sort((a, b) => a - b).join(',')}|${[...grid.stars].sort((a, b) => a - b).join(',')}`
  : null;
