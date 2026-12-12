import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { gridTooltipLines } from './gridTooltipLines.ts';
import ChartLegend from '../../../components/chartLegend/ChartLegend.tsx';
import ScatterPoints from '../../../components/scatterPoints/ScatterPoints.tsx';
import GeometrySection from '../shared/GeometrySection.tsx';
import HighlightDot from './HighlightDot.tsx';
import ReferenceTooltip from './ReferenceTooltip.tsx';

type SumAmplitudeChartProps = Pick<GeometryPageViewModel, 'sumAmplitudeData' | 'referenceSumAmplitude' | 'referenceGrid'>;

const POINT_COLOR = '#7c6fd1';

const SumAmplitudeChart = ({ sumAmplitudeData, referenceSumAmplitude, referenceGrid }: SumAmplitudeChartProps) => (
  <GeometrySection
    title="Somme × Amplitude"
    testId="scatter-sum-amplitude"
    description={
      <>
        Chaque point est un tirage historique : la somme des 5 numéros (axe horizontal) et l'amplitude, l'écart
        entre le plus petit et le plus grand numéro (axe vertical). Un point isolé, loin du nuage principal,
        signifie une somme ou une amplitude inhabituelle par rapport à l'historique - ça ne présage en rien de
        la suite.
      </>
    }
  >
    <ResponsiveContainer width="100%" height={300}>
      <ScatterChart data={sumAmplitudeData}>
        <CartesianGrid />
        <XAxis dataKey="sum" name="Somme" type="number" includeHidden />
        <YAxis dataKey="range" name="Amplitude" type="number" includeHidden />
        <Tooltip content={(props) => <ReferenceTooltip {...props} grid={referenceGrid} />} />
        <Scatter hide data={sumAmplitudeData} />
        <ScatterPoints data={sumAmplitudeData} xKey="sum" yKey="range" xLabel="Somme" yLabel="Amplitude" fill={POINT_COLOR} getTooltipLines={gridTooltipLines} />
        <Scatter isAnimationActive={false} data={referenceSumAmplitude} shape={HighlightDot} />
      </ScatterChart>
    </ResponsiveContainer>
    <ChartLegend
      items={[
        { color: POINT_COLOR, label: 'Tirages historiques' },
        { color: 'var(--accent-reference)', label: 'Grille de référence' },
      ]}
    />
  </GeometrySection>
);

export default SumAmplitudeChart;
