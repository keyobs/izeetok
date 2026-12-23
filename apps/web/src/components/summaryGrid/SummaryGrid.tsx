import styles from './SummaryGrid.module.scss';
import { memo, useEffect, useId, useRef } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { RiArrowDownSLine } from 'react-icons/ri';
import type { ReactNode } from 'react';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { useGridStatistics } from '../../features/evaluation/useGridStatistics.ts';
import { useGridFamily } from '../../features/discovery/useGridFamily.ts';
import { useScrollMetrics } from './useScrollMetrics.ts';
import GridForm from './form/GridForm.tsx';
import GridMetrics from './metrics/GridMetrics.tsx';

// Below this width the metrics no longer fit beside the grid.
const INLINE_METRICS_QUERY = '(min-width: 1200px)';

interface SummaryGridProps {
  grid: Grid | null;
  onSubmit: (grid: Grid) => void;
  submitLabel: string;
  actionsVariant?: 'icons' | 'text';
  submitButtonTestId?: string;
  renderStarsAction?: (grid: Grid | null) => ReactNode;
  collapseThreshold?: number;
}

const SummaryGrid = ({ grid, onSubmit, submitLabel, actionsVariant, submitButtonTestId, renderStarsAction, collapseThreshold = 0 }: SummaryGridProps) => {
  const { scores, exactMatch, earliestDrawDate, isHistoryLoading, isDrawsError, onRetryDraws } = useGridStatistics(grid);
  const { family, isFamilyLoading } = useGridFamily(grid);
  const gridKey = grid ? `${grid.numbers.join('-')}:${grid.stars.join('-')}` : 'empty';
  const isInline = useMediaQuery(INLINE_METRICS_QUERY, { noSsr: true });
  const { isOpen: isExpanded, toggle } = useScrollMetrics(collapseThreshold);
  // Beside the grid, the metrics add no height: nothing to collapse.
  const isOpen = isInline || isExpanded;
  const metricsId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen && panelRef.current?.contains(document.activeElement)) toggleRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  return (
    <div className={styles.summary} data-inline={isInline} data-testid="summary-grid">
      <GridForm onSubmit={onSubmit} submitLabel={submitLabel} actionsVariant={actionsVariant} submitButtonTestId={submitButtonTestId} initialGrid={grid} markModified="changes" renderStarsAction={renderStarsAction} />
      <div className={styles.metrics}>
        <div id={metricsId} ref={panelRef} className={styles.metricsPanel} data-open={isOpen} inert={!isOpen} aria-hidden={!isOpen} data-testid="grid-metrics-panel">
          <div className={styles.metricsContent}>
            <GridMetrics
              isCompact={isInline}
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
        {!isInline && <button ref={toggleRef} type="button" className={styles.metricsToggle} aria-expanded={isOpen} aria-controls={metricsId} aria-label={isOpen ? 'Réduire les statistiques de la grille' : 'Afficher les statistiques de la grille'} onClick={toggle} data-testid="grid-metrics-toggle">
          <RiArrowDownSLine aria-hidden="true" />
        </button>}
      </div>
    </div>
  );
};

export default memo(SummaryGrid);
