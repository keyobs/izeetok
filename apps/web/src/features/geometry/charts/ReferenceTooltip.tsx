import { DefaultTooltipContent } from 'recharts';
import type { TooltipContentProps, TooltipValueType } from 'recharts';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { gridTooltipLines } from './gridTooltipLines.ts';

interface ReferenceTooltipProps extends TooltipContentProps<TooltipValueType, string | number> {
  grid: Grid | null;
}

const ReferenceTooltip = ({ grid, ...props }: ReferenceTooltipProps) => {
  if (!props.active || !props.payload.length || !grid) return null;
  return (
    <div role="tooltip" style={{ background: 'var(--surface-raised)', color: 'var(--text)', border: '1px solid var(--border)', padding: 10 }}>
      <DefaultTooltipContent
        {...props}
        contentStyle={{ background: 'transparent', border: 'none', padding: 0 }}
        itemStyle={{ color: 'var(--text)' }}
        labelStyle={{ color: 'var(--text)' }}
      />
      {gridTooltipLines({ grid }).map((line) => <div key={line}>{line}</div>)}
    </div>
  );
};

export default ReferenceTooltip;
