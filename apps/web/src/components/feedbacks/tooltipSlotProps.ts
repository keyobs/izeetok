import type { TooltipProps } from '@mui/material/Tooltip';

// The app's tooltip look, shared by every MUI Tooltip.
export const TOOLTIP_SLOT_PROPS: TooltipProps['slotProps'] = {
  tooltip: { sx: {
    bgcolor: 'var(--surface-raised)', color: 'var(--text)',
    border: '1px solid var(--border-strong)', maxWidth: 360,
    fontFamily: 'inherit', fontSize: '0.8125rem', lineHeight: 1.6, padding: '12px 16px',
  } },
  arrow: { sx: { color: 'var(--surface-raised)' } },
};
