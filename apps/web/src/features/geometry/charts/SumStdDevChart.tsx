import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { formatDecimal } from '../core/format.ts';
import ChartLegend from '../../../components/chartLegend/ChartLegend.tsx';
import ExpandableChart from './ExpandableChart.tsx';
import HistoryScatter from './HistoryScatter.tsx';

type SumStdDevChartProps = Pick<GeometryPageViewModel, 'points' | 'referencePoint'>;

const POINT_COLOR = 'rgba(79, 157, 143, 0.85)';

const SumStdDevChart = ({ points, referencePoint }: SumStdDevChartProps) => (
  <ExpandableChart
    title="Somme × écart-type"
    testId="scatter-sum-stddev"
    height={174}
    renderChart={(height, isExpanded) => (
      <HistoryScatter
        points={points}
        referencePoint={referencePoint}
        yKey="stdDev"
        yLabel="Écart-type"
        yTicks={[0, 12, 24]}
        color={POINT_COLOR}
        height={height}
        pointRadius={isExpanded ? 3.5 : 2}
      />
    )}
    legend={
      <ChartLegend
        items={[
          { color: POINT_COLOR, label: 'Tirages' },
          ...(referencePoint ? [{
            color: 'var(--accent-reference)',
            label: `Grille · σ ${formatDecimal(referencePoint.stdDev, 1)}`,
          }] : []),
        ]}
      />
    }
  />
);

export default SumStdDevChart;
