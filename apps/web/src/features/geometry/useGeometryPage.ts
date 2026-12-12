import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDraws } from '../../hooks/useDraws.ts';
import { useEvaluatedGrid } from '../../providers/EvaluatedGridContext.tsx';
import type { GridVariation } from '@izeetok/analysis/generateVariations';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import type { NearestNeighbor } from '@izeetok/analysis/geometry/nearestNeighbors';
import { DECADE_LABELS, geometryHistoryOptions, geometryReferenceOptions } from './core/geometryQueries.ts';

export type ReferenceSource = 'latest' | 'evaluated' | 'custom';

export const SOURCE_LABELS: Record<ReferenceSource, string> = {
  latest: 'Dernier tirage',
  evaluated: 'Grille évaluée',
  custom: 'Saisie libre',
};

export const SOURCE_HINTS: Record<ReferenceSource, string> = {
  latest: 'Le dernier tirage officiel enregistré, pris comme exemple.',
  evaluated: "La grille que vous avez évaluée sur /evaluation.",
  custom: "Entrez n'importe quelle grille pour la situer dans l'historique.",
};

interface SumAmplitudePoint {
  grid: Grid;
  sum: number;
  range: number;
}

interface SumStdDevPoint {
  grid: Grid;
  sum: number;
  stdDev: number;
}

interface DecadeHistogramBar {
  decade: string;
  count: number;
  hasReference: boolean;
}

export interface GeometryPageViewModel {
  isLoading: boolean;
  isDrawsError: boolean;
  onRetryDraws: () => void;
  hasEntries: boolean;
  source: ReferenceSource;
  onSourceChange: (source: ReferenceSource) => void;
  isEvaluatedSourceAvailable: boolean;
  onCustomGridSubmit: (grid: Grid) => void;
  referenceGrid: Grid | null;
  latestEntryDate: string | undefined;
  sumAmplitudeData: SumAmplitudePoint[];
  referenceSumAmplitude: SumAmplitudePoint[];
  sumStdDevData: SumStdDevPoint[];
  referenceSumStdDev: SumStdDevPoint[];
  decadeHistogram: DecadeHistogramBar[];
  referenceVariation: GridVariation | null;
  neighbors: NearestNeighbor<Draw>[];
  maxNeighborDistance: number;
}

export const useGeometryPage = (): GeometryPageViewModel => {
  const { draws, preparedHistory, historyRevision, isLoading, isError, refetch } = useDraws();

  const { evaluatedGrid } = useEvaluatedGrid();

  const [source, setSource] = useState<ReferenceSource>(evaluatedGrid ? 'evaluated' : 'latest');
  const [customGrid, setCustomGrid] = useState<Grid | null>(null);

  const latestEntry = preparedHistory?.latestFirst[0];
  const referenceGrid = source === 'latest' ? latestEntry?.descriptor.grid ?? null
    : source === 'evaluated' ? evaluatedGrid : customGrid;
  const historical = useQuery(geometryHistoryOptions(historyRevision, preparedHistory));
  const reference = useQuery(geometryReferenceOptions(
    referenceGrid, historyRevision, preparedHistory, source === 'latest' ? latestEntry?.item.id ?? null : null,
  ));
  const decadeHistogram = useMemo(() => DECADE_LABELS.map((decade, index) => ({
    decade,
    count: historical.data?.decadeCounts[index] ?? 0,
    hasReference: (reference.data?.referenceDecades[index] ?? 0) > 0,
  })), [historical.data, reference.data]);
  const needsReference = referenceGrid !== null && draws.length > 0;

  return {
    isLoading: isLoading || (preparedHistory !== null && historical.isPending)
      || (needsReference && reference.isPending),
    isDrawsError: isError || historical.isError || reference.isError,
    onRetryDraws: () => {
      if (isError) refetch();
      else {
        if (historical.isError) void historical.refetch();
        if (reference.isError) void reference.refetch();
      }
    },
    hasEntries: draws.length > 0 && historical.data !== undefined,
    source,
    onSourceChange: setSource,
    isEvaluatedSourceAvailable: Boolean(evaluatedGrid),
    onCustomGridSubmit: setCustomGrid,
    referenceGrid,
    latestEntryDate: latestEntry?.item.date,
    sumAmplitudeData: historical.data?.sumAmplitudeData ?? [],
    referenceSumAmplitude: reference.data?.referenceSumAmplitude ?? [],
    sumStdDevData: historical.data?.sumStdDevData ?? [],
    referenceSumStdDev: reference.data?.referenceSumStdDev ?? [],
    decadeHistogram,
    referenceVariation: reference.data?.referenceVariation ?? null,
    neighbors: reference.data?.neighbors ?? [],
    maxNeighborDistance: reference.data?.maxNeighborDistance ?? 0,
  };
};
