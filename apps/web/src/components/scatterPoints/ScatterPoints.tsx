import { useMemo, useState } from 'react';
import { usePlotArea, useXAxisScale, useYAxisScale } from 'recharts';

interface ScatterPointsProps<T> {
  data: T[];
  xKey: keyof T;
  yKey: keyof T;
  xLabel: string;
  yLabel: string;
  fill: string;
  radius?: number;
  getTooltipLines?: (point: T) => string[];
}

// Same area as the default Recharts symbol.
const DEFAULT_RADIUS = Math.sqrt(64 / Math.PI);

// Render one SVG layer, without a store subscription and component tree per point.
// Recharts still owns the axes and their scales; no scientific coordinates change.
const ScatterPoints = <T,>({ data, xKey, yKey, xLabel, yLabel, fill, radius = DEFAULT_RADIUS, getTooltipLines }: ScatterPointsProps<T>) => {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const area = usePlotArea();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const points = useMemo(() => data.flatMap((point) => {
    const x = point[xKey];
    const y = point[yKey];
    if (typeof x !== 'number' || typeof y !== 'number') return [];
    const cx = xScale?.(x);
    const cy = yScale?.(y);
    return cx !== undefined && cy !== undefined && Number.isFinite(cx) && Number.isFinite(cy)
      ? [{ x, y, cx, cy, data: point }] : [];
  }), [data, xKey, yKey, xScale, yScale]);
  if (!area || points.length === 0) return null;
  const active = activeIndex === null ? null : points[activeIndex];
  const extraLines = active && getTooltipLines ? getTooltipLines(active.data) : [];
  const tooltipHeight = 60 + extraLines.length * 20;
  const tooltipX = active ? Math.max(area.x, Math.min(active.cx + 10, area.x + area.width - 210)) : 0;
  const tooltipY = active ? Math.max(area.y, Math.min(active.cy + 10, area.y + area.height - tooltipHeight)) : 0;
  const format = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 3 });
  const description = active ? [`${xLabel} : ${format(active.x)}`, `${yLabel} : ${format(active.y)}`, ...extraLines].join(', ') : '';

  return (
    <g
      role="group"
      tabIndex={0}
      aria-label={`${points.length} points, ${xLabel} × ${yLabel}. Flèches pour parcourir, Échap pour fermer.`}
      onFocus={() => setActiveIndex(0)}
      onBlur={() => setActiveIndex(null)}
      onMouseLeave={() => setActiveIndex(null)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          // Close the tooltip first, not the dialog the chart may sit in.
          if (active) event.stopPropagation();
          setActiveIndex(null);
        }
        else if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
          event.preventDefault();
          const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
          setActiveIndex((index) => ((index ?? 0) + direction + points.length) % points.length);
        }
      }}
      data-testid="scatter-points"
    >
      {points.map((point, index) => (
        <circle
          key={index} cx={point.cx} cy={point.cy} r={radius} fill={fill}
          onMouseEnter={() => setActiveIndex(index)} onTouchStart={() => setActiveIndex(index)}
          data-testid="scatter-point" aria-hidden="true"
        />
      ))}
      {active && <g transform={`translate(${tooltipX},${tooltipY})`} pointerEvents="none" role="tooltip" aria-label={description}>
        <rect width={210} height={tooltipHeight} rx={4} fill="var(--surface-raised)" stroke="var(--border)" />
        <text x={10} y={24} fill="var(--text)" fontSize={12}>{xLabel} : {format(active.x)}</text>
        <text x={10} y={44} fill="var(--text)" fontSize={12}>{yLabel} : {format(active.y)}</text>
        {extraLines.map((line, index) => (
          <text key={index} x={10} y={64 + index * 20} fill="var(--text)" fontSize={12}>{line}</text>
        ))}
        <text aria-live="polite" fill="transparent" fontSize={0}>{description}</text>
      </g>}
    </g>
  );
};

export default ScatterPoints;
