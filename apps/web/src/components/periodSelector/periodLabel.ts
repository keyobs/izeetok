import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';

export const periodLabel = (window: TemporalWindow): string => {
  if (window === 'all') return 'Tout';
  return window === 1 ? '1 an' : `${window} ans`;
};
