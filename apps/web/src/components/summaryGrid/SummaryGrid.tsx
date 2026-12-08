import styles from './SummaryGrid.module.scss';
import { memo } from 'react';
import type { ReactNode } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { useGridStatistics } from '../../features/evaluation/useGridStatistics.ts';
import GridForm from './form/GridForm.tsx';
import GridMetrics from './metrics/GridMetrics.tsx';

interface SummaryGridProps {
  grid: Grid | null;
  onSubmit: (grid: Grid) => void;
  submitLabel: string;
  submitButtonTestId?: string;
  renderStarsAction?: (grid: Grid | null) => ReactNode;
}

const SummaryGrid = ({ grid, onSubmit, submitLabel, submitButtonTestId, renderStarsAction }: SummaryGridProps) => {
  const { scores, exactMatch, earliestDrawDate, isHistoryLoading, isDrawsError, onRetryDraws } = useGridStatistics(grid);
  const gridKey = grid ? `${grid.numbers.join('-')}:${grid.stars.join('-')}` : 'empty';

  return (
    <div className={styles.summary} data-testid="summary-grid">
      <GridForm onSubmit={onSubmit} submitLabel={submitLabel} submitButtonTestId={submitButtonTestId} initialGrid={grid} renderStarsAction={renderStarsAction} />
      <GridMetrics
        gridKey={gridKey}
        hasGrid={grid !== null}
        scores={scores}
        exactMatch={exactMatch}
        earliestDrawDate={earliestDrawDate}
        isLoading={isHistoryLoading}
        isError={isDrawsError}
        onRetry={onRetryDraws}
      />
    </div>
  );
};

export default memo(SummaryGrid);
