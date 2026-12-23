import { useMemo, useState } from 'react';
import { useDraws } from '../../hooks/useDraws.ts';
import { useEvaluatedGrid } from '../../providers/EvaluatedGridContext.tsx';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { TemporalWindow } from '@izeetok/analysis/scoring/TemporalWindow';
import { filterByWindow, latestDrawDate } from '@izeetok/analysis/scoring/TemporalWindow';
import { buildGeometryDescriptor } from '@izeetok/analysis/geometry/GeometryDescriptor';
import { computeGeometryDistance } from '@izeetok/analysis/geometry/GeometryDistance';

export interface DrawRow {
  draw: Draw;
  sum: number;
  range: number;
  oddCount: number;
  evenCount: number;
  signature: string;
  distanceToPrevious: number | null;
}

const buildRowsMostRecentFirst = (draws: Draw[]): DrawRow[] => {
  const sortedAscending = [...draws].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  const rows: DrawRow[] = [];
  let previousDescriptor: ReturnType<typeof buildGeometryDescriptor> | null = null;

  for (const draw of sortedAscending) {
    const descriptor = buildGeometryDescriptor({ numbers: draw.numbers, stars: draw.stars });
    rows.push({
      draw,
      sum: descriptor.sum,
      range: descriptor.range,
      oddCount: descriptor.oddCount,
      evenCount: descriptor.evenCount,
      signature: descriptor.decadeBuckets.join('-'),
      distanceToPrevious: previousDescriptor
        ? computeGeometryDistance(descriptor, previousDescriptor).total
        : null,
    });
    previousDescriptor = descriptor;
  }

  return rows.reverse();
};

export interface DrawsPageViewModel {
  isLoading: boolean;
  isDrawsError: boolean;
  onRetryDraws: () => void;
  hasData: boolean;
  rows: DrawRow[];
  selectedWindow: TemporalWindow;
  onSelectWindow: (window: TemporalWindow) => void;
  isHighlightOn: boolean;
  onToggleHighlight: () => void;
  isHighlightAvailable: boolean;
  highlightGrid: Grid | null;
}

export const useDrawsPage = (): DrawsPageViewModel => {
  const [selectedWindow, setSelectedWindow] = useState<TemporalWindow>(1);
  const [isHighlightOn, setIsHighlightOn] = useState(false);

  const { draws, isLoading, isError: isDrawsError, refetch: onRetryDraws } = useDraws();
  const { evaluatedGrid } = useEvaluatedGrid();

  // Built on the whole history: a period's first draw keeps its distance to the one before.
  const allRows = useMemo(() => buildRowsMostRecentFirst(draws), [draws]);
  const rows = useMemo(() => {
    const inWindow = new Set(filterByWindow(draws, selectedWindow, latestDrawDate(draws)).map((draw) => draw.id));
    return allRows.filter((row) => inWindow.has(row.draw.id));
  }, [allRows, draws, selectedWindow]);

  return {
    isLoading,
    isDrawsError,
    onRetryDraws,
    hasData: draws.length > 0,
    rows,
    selectedWindow,
    onSelectWindow: setSelectedWindow,
    isHighlightOn,
    onToggleHighlight: () => setIsHighlightOn((previous) => !previous),
    isHighlightAvailable: Boolean(evaluatedGrid),
    highlightGrid: isHighlightOn ? evaluatedGrid : null,
  };
};
