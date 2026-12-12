import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { gridTooltipLines } from './gridTooltipLines.ts';
import ChartLegend from '../../../components/chartLegend/ChartLegend.tsx';
import ScatterPoints from '../../../components/scatterPoints/ScatterPoints.tsx';
import GeometrySection from '../shared/GeometrySection.tsx';
import HighlightDot from './HighlightDot.tsx';
import ReferenceTooltip from './ReferenceTooltip.tsx';

type SumStdDevChartProps = Pick<GeometryPageViewModel, 'sumStdDevData' | 'referenceSumStdDev' | 'referenceGrid'>;

const POINT_COLOR = '#4f9d8f';

const SumStdDevChart = ({ sumStdDevData, referenceSumStdDev, referenceGrid }: SumStdDevChartProps) => (
  <GeometrySection
    title="Somme × Écart-type"
    testId="scatter-sum-stddev"
    description={
      <>
        Même principe, avec l'écart-type (axe vertical) : il mesure si les 5 numéros sont plutôt regroupés ou
        dispersés autour de leur moyenne. Là encore, un point excentré indique juste un profil rare dans
        l'historique, pas un signal prédictif.
      </>
    }
  >
    <ResponsiveContainer width="100%" height={300}>
      <ScatterChart data={sumStdDevData}>
        <CartesianGrid />
        <XAxis dataKey="sum" name="Somme" type="number" includeHidden />
        <YAxis dataKey="stdDev" name="Écart-type" type="number" includeHidden />
        <Tooltip content={(props) => <ReferenceTooltip {...props} grid={referenceGrid} />} />
        <Scatter hide data={sumStdDevData} />
        <ScatterPoints data={sumStdDevData} xKey="sum" yKey="stdDev" xLabel="Somme" yLabel="Écart-type" fill={POINT_COLOR} getTooltipLines={gridTooltipLines} />
        <Scatter isAnimationActive={false} data={referenceSumStdDev} shape={HighlightDot} />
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

export default SumStdDevChart;
