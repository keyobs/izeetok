import { useMemo, useState } from 'react';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { buildGeometryDescriptor } from '@izeetok/analysis/geometry/GeometryDescriptor';
import { findNearestNeighbors } from '@izeetok/analysis/geometry/nearestNeighbors';
import type { NearestNeighbor } from '@izeetok/analysis/geometry/nearestNeighbors';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import { DECADE_LABELS, averageDecades, entriesInWindow, toGeometryPoint } from './core/describeHistory.ts';
import type { GeometryPoint } from './core/describeHistory.ts';
import { situateGrid } from './core/situateGrid.ts';
import type { ValueSituation } from './core/situateGrid.ts';
import { useDraws } from '../../hooks/useDraws.ts';
import { useEvaluatedGrid } from '../../providers/EvaluatedGridContext.tsx';

export type ReferenceSource = 'latest' | 'evaluated' | 'custom';

const NEIGHBOR_COUNT = 6;

interface DecadeBar {
  decade: string;
  average: number;
  reference: number;
}

export interface GeometryPageViewModel {
  isLoading: boolean;
  isDrawsError: boolean;
  onRetryDraws: () => void;
  hasEntries: boolean;
  source: ReferenceSource;
  onSourceChange: (source: ReferenceSource) => void;
  isEvaluatedSourceAvailable: boolean;
  /** The grid last analysed in free entry, null until then. */
  customGrid: Grid | null;
  onCustomGridSubmit: (grid: Grid) => void;
  selectedWindow: TemporalWindow;
  onSelectWindow: (window: TemporalWindow) => void;
  /** First and last draw dates of the period, null without any draw. */
  period: { from: string; to: string } | null;
  points: GeometryPoint[];
  decades: DecadeBar[];
  referencePoint: GeometryPoint | null;
  situation: ValueSituation[];
  neighbors: NearestNeighbor<Draw>[];
}

export const useGeometryPage = (): GeometryPageViewModel => {
  const { preparedHistory, isLoading, isError, refetch } = useDraws();
  const { evaluatedGrid } = useEvaluatedGrid();

  const [source, setSource] = useState<ReferenceSource>(evaluatedGrid ? 'evaluated' : 'latest');
  const [customGrid, setCustomGrid] = useState<Grid | null>(null);
  const [selectedWindow, setSelectedWindow] = useState<TemporalWindow>(1);

  const latestEntry = preparedHistory?.latestFirst[0];
  const referenceGrid = source === 'latest' ? latestEntry?.descriptor.grid ?? null
    : source === 'evaluated' ? evaluatedGrid : customGrid;
  // The latest draw would otherwise be its own nearest neighbor.
  const excludedDrawId = source === 'latest' ? latestEntry?.item.id : undefined;

  const history = useMemo(() => {
    const entries = entriesInWindow(preparedHistory, selectedWindow);
    return {
      entries,
      points: entries.map(({ descriptor }) => toGeometryPoint(descriptor)),
      averages: averageDecades(entries),
      period: entries.length === 0 ? null : { from: entries[entries.length - 1].item.date, to: entries[0].item.date },
    };
  }, [preparedHistory, selectedWindow]);

  const reference = useMemo(() => {
    if (!referenceGrid) return null;
    const descriptor = buildGeometryDescriptor(referenceGrid);
    return {
      point: toGeometryPoint(descriptor),
      decades: descriptor.decadeBuckets,
      situation: situateGrid(referenceGrid, history.entries.map(({ item }) => item)),
      neighbors: findNearestNeighbors(
        descriptor, history.entries.filter(({ item }) => item.id !== excludedDrawId), NEIGHBOR_COUNT,
      ),
    };
  }, [referenceGrid, excludedDrawId, history]);

  const decades = useMemo(() => DECADE_LABELS.map((decade, index) => ({
    decade,
    average: history.averages[index],
    reference: reference?.decades[index] ?? 0,
  })), [history, reference]);

  return {
    isLoading,
    isDrawsError: isError,
    onRetryDraws: refetch,
    hasEntries: history.entries.length > 0,
    source,
    onSourceChange: setSource,
    isEvaluatedSourceAvailable: Boolean(evaluatedGrid),
    customGrid,
    onCustomGridSubmit: setCustomGrid,
    selectedWindow,
    onSelectWindow: setSelectedWindow,
    period: history.period,
    points: history.points,
    decades,
    referencePoint: reference?.point ?? null,
    situation: reference?.situation ?? [],
    neighbors: reference?.neighbors ?? [],
  };
};
