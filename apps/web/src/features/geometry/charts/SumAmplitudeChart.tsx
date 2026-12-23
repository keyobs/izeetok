import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import ChartLegend from '../../../components/chartLegend/ChartLegend.tsx';
import ExpandableChart from './ExpandableChart.tsx';
import HistoryScatter from './HistoryScatter.tsx';

type SumAmplitudeChartProps = Pick<GeometryPageViewModel, 'points' | 'referencePoint'>;

const POINT_COLOR = 'rgba(124, 111, 209, 0.8)';

const SumAmplitudeChart = ({ points, referencePoint }: SumAmplitudeChartProps) => (
  <ExpandableChart
    title="Somme × amplitude"
    hint="un point = un tirage"
    testId="scatter-sum-amplitude"
    height={236}
    renderChart={(height, isExpanded) => (
      <HistoryScatter
        points={points}
        referencePoint={referencePoint}
        yKey="range"
        yLabel="Amplitude"
        yTicks={[0, 25, 50]}
        color={POINT_COLOR}
        height={height}
        pointRadius={isExpanded ? 3.5 : 2.5}
      />
    )}
    legend={
      <ChartLegend
        items={[
          { color: POINT_COLOR, label: 'Tirages historiques' },
          ...(referencePoint ? [{
            color: 'var(--accent-reference)',
            label: `Grille de référence · somme ${referencePoint.sum}, amplitude ${referencePoint.range}`,
          }] : []),
        ]}
      />
    }
  />
);

export default SumAmplitudeChart;
