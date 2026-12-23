import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import { formatDecimal } from '../core/format.ts';
import ChartLegend from '../../../components/chartLegend/ChartLegend.tsx';
import { AXIS_PROPS } from './axisProps.ts';
import ExpandableChart from './ExpandableChart.tsx';

type DecadeHistogramProps = Pick<GeometryPageViewModel, 'decades' | 'referencePoint'>;

const AVERAGE_COLOR = 'color-mix(in srgb, var(--accent-structure) 55%, var(--surface))';
const REFERENCE_COLOR = 'var(--accent-reference)';

const DecadeHistogram = ({ decades, referencePoint }: DecadeHistogramProps) => (
  <ExpandableChart
    title="Dizaines"
    hint="numéros par tirage"
    testId="decade-histogram"
    height={174}
    renderChart={(height) => (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={decades} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barGap={2} barCategoryGap="15%">
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis {...AXIS_PROPS} dataKey="decade" height={20} interval={0} />
          <YAxis {...AXIS_PROPS} width={16} allowDecimals={false} domain={[0, (max: number) => Math.max(3, Math.ceil(max))]} />
          <Tooltip
            cursor={{ fill: 'var(--border)', opacity: 0.4 }}
            contentStyle={{ background: 'var(--surface-raised)', borderColor: 'var(--border)', color: 'var(--text)', fontSize: 12 }}
            itemStyle={{ color: 'var(--text)' }}
            formatter={(value) => (typeof value === 'number' && !Number.isInteger(value) ? formatDecimal(value, 2) : value)}
          />
          <Bar isAnimationActive={false} dataKey="average" name="Moyenne des tirages" fill={AVERAGE_COLOR} radius={[3, 3, 0, 0]} />
          {referencePoint && (
            <Bar isAnimationActive={false} dataKey="reference" name="Grille" fill={REFERENCE_COLOR} radius={[3, 3, 0, 0]} />
          )}
        </BarChart>
      </ResponsiveContainer>
    )}
    legend={
      <ChartLegend
        items={[
          { color: AVERAGE_COLOR, label: 'Moyenne' },
          ...(referencePoint ? [{ color: REFERENCE_COLOR, label: 'Grille' }] : []),
        ]}
      />
    }
  />
);

export default DecadeHistogram;
