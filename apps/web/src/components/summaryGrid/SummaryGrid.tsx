import styles from './SummaryGrid.module.scss';
import { memo, useEffect, useId, useRef } from 'react';
import { RiArrowDownSLine } from 'react-icons/ri';
import type { ReactNode } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { useGridStatistics } from '../../features/evaluation/useGridStatistics.ts';
import { useGridFamily } from '../../features/discovery/useGridFamily.ts';
import { useScrollMetrics } from './useScrollMetrics.ts';
import GridForm from './form/GridForm.tsx';
import GridMetrics from './metrics/GridMetrics.tsx';

interface SummaryGridProps {
  grid: Grid | null;
  onSubmit: (grid: Grid) => void;
  submitLabel: string;
  submitButtonTestId?: string;
  renderStarsAction?: (grid: Grid | null) => ReactNode;
  collapseThreshold?: number;
}

const SummaryGrid = ({ grid, onSubmit, submitLabel, submitButtonTestId, renderStarsAction, collapseThreshold = 0 }: SummaryGridProps) => {
  const { scores, exactMatch, earliestDrawDate, isHistoryLoading, isDrawsError, onRetryDraws } = useGridStatistics(grid);
  const { family, isFamilyLoading } = useGridFamily(grid);
  const gridKey = grid ? `${grid.numbers.join('-')}:${grid.stars.join('-')}` : 'empty';
  const { isOpen, toggle } = useScrollMetrics(collapseThreshold);
  const metricsId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen && panelRef.current?.contains(document.activeElement)) toggleRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  return (
    <div className={styles.summary} data-testid="summary-grid">
      <GridForm onSubmit={onSubmit} submitLabel={submitLabel} submitButtonTestId={submitButtonTestId} initialGrid={grid} renderStarsAction={renderStarsAction} />
      <div className={styles.metricsCollapse}>
        <div id={metricsId} ref={panelRef} className={styles.metricsPanel} data-open={isOpen} inert={!isOpen} aria-hidden={!isOpen} data-testid="grid-metrics-panel">
          <div className={styles.metricsContent}>
            <GridMetrics
              gridKey={gridKey}
              hasGrid={grid !== null}
              scores={scores}
              family={family}
              isFamilyLoading={isFamilyLoading}
              exactMatch={exactMatch}
              earliestDrawDate={earliestDrawDate}
              isLoading={isHistoryLoading}
              isError={isDrawsError}
              onRetry={onRetryDraws}
            />
          </div>
        </div>
        <button ref={toggleRef} type="button" className={styles.metricsToggle} aria-expanded={isOpen} aria-controls={metricsId} aria-label={isOpen ? 'Réduire les statistiques de la grille' : 'Afficher les statistiques de la grille'} onClick={toggle} data-testid="grid-metrics-toggle">
          <RiArrowDownSLine aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default memo(SummaryGrid);
