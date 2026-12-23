import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { GeometryPoint } from '../core/describeHistory.ts';
import ScatterPoints from '../../../components/scatterPoints/ScatterPoints.tsx';
import { gridTooltipLines } from './gridTooltipLines.ts';
import { AXIS_PROPS } from './axisProps.ts';
import HighlightDot from './HighlightDot.tsx';
import ReferenceTooltip from './ReferenceTooltip.tsx';

interface HistoryScatterProps {
  points: GeometryPoint[];
  referencePoint: GeometryPoint | null;
  yKey: 'range' | 'stdDev';
  yLabel: string;
  yTicks: number[];
  color: string;
  height: number;
  pointRadius: number;
}

// Every possible sum of 5 numbers: axes stay still when the period changes.
const SUM_DOMAIN = [15, 240];
const SUM_TICKS = [25, 75, 125, 175, 225];

/** Period's draws by sum (horizontal) and another measure, with the reference grid on top. */
const HistoryScatter = ({ points, referencePoint, yKey, yLabel, yTicks, color, height, pointRadius }: HistoryScatterProps) => (
  <ResponsiveContainer width="100%" height={height}>
    {/* ScatterPoints is the keyboard entry: no second tab stop on the chart. */}
    <ScatterChart accessibilityLayer={false} data={points} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
      <XAxis {...AXIS_PROPS} dataKey="sum" name="Somme" type="number" domain={SUM_DOMAIN} ticks={SUM_TICKS} height={20} includeHidden />
      <YAxis {...AXIS_PROPS} dataKey={yKey} name={yLabel} type="number" domain={[0, yTicks[yTicks.length - 1]]} ticks={yTicks} width={24} includeHidden />
      <Tooltip content={(props) => <ReferenceTooltip {...props} grid={referencePoint?.grid ?? null} />} />
      <Scatter hide data={points} />
      <ScatterPoints data={points} xKey="sum" yKey={yKey} xLabel="Somme" yLabel={yLabel} fill={color} radius={pointRadius} getTooltipLines={gridTooltipLines} />
      {/* Recharts falls back to the chart data when a series is empty. */}
      {referencePoint && <Scatter isAnimationActive={false} data={[referencePoint]} shape={HighlightDot} />}
    </ScatterChart>
  </ResponsiveContainer>
);

export default HistoryScatter;
