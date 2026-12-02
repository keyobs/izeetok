import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';

export const windowLabel = (window: TemporalWindow): string => (window === 'all' ? 'Tout' : `${window} an(s)`);
