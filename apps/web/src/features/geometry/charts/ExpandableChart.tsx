import styles from './ExpandableChart.module.scss';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import Dialog from '@mui/material/Dialog';
import { RiCloseLine, RiExpandDiagonalLine } from 'react-icons/ri';
import Panel from '../shared/Panel.tsx';

interface ExpandableChartProps {
  title: string;
  hint?: string;
  testId: string;
  height: number;
  legend: ReactNode;
  renderChart: (height: number, isExpanded: boolean) => ReactNode;
}

const EXPANDED_HEIGHT = 480;

/** Chart panel whose chart can be reopened larger in a dialog. */
const ExpandableChart = ({ title, hint, testId, height, legend, renderChart }: ExpandableChartProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const titleId = useId();

  return (
    <Panel
      title={title}
      hint={hint}
      testId={testId}
      action={
        <button
          type="button"
          className={styles.iconButton}
          aria-label={`Agrandir le graphique ${title}`}
          title="Agrandir"
          onClick={() => setIsExpanded(true)}
          data-testid={`${testId}-expand`}
        >
          <RiExpandDiagonalLine aria-hidden="true" />
        </button>
      }
    >
      {renderChart(height, false)}
      {legend}
      <Dialog
        open={isExpanded}
        onClose={() => setIsExpanded(false)}
        aria-labelledby={titleId}
        maxWidth={false}
        slotProps={{ paper: { className: styles.dialog } }}
      >
        <div className={styles.dialogHeading}>
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Fermer"
            onClick={() => setIsExpanded(false)}
            data-testid={`${testId}-close`}
          >
            <RiCloseLine aria-hidden="true" />
          </button>
        </div>
        {renderChart(EXPANDED_HEIGHT, true)}
        {legend}
      </Dialog>
    </Panel>
  );
};

export default ExpandableChart;
