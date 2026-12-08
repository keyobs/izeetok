import { createTheme } from '@mui/material/styles';

// Dark MUI theme mirroring the design tokens declared in index.css. MUI needs
// concrete colors (it derives hover/disabled shades from them), so the token
// values are duplicated here rather than referenced through var(--...).
// Keep both in sync until the theme rework lands.
const tokens = {
  bg: '#0a0c11',
  surface: '#12151d',
  surfaceRaised: '#171b25',
  border: '#262b38',
  text: '#e6e8ee',
  textMuted: '#8b92a5',
  structure: '#7dd3fc',
  originality: '#fbbf6b',
  temporal: '#b9a3fb',
  confidence: '#5fe0b5',
  reference: '#ff5eae',
  danger: '#f2707d',
};

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: tokens.structure },
    secondary: { main: tokens.temporal },
    success: { main: tokens.confidence },
    warning: { main: tokens.originality },
    error: { main: tokens.danger },
    background: { default: tokens.bg, paper: tokens.surface },
    text: { primary: tokens.text, secondary: tokens.textMuted },
    divider: tokens.border,
  },
  typography: {
    fontFamily: "'Inter', system-ui, 'Segoe UI', Roboto, sans-serif",
  },
  shape: { borderRadius: 10 },
  components: {
    MuiSlider: {
      styleOverrides: {
        rail: { backgroundColor: '#2a3346', opacity: 1 },
        thumb: {
          width: 20,
          height: 20,
          backgroundColor: '#fff',
          border: '4px solid currentColor',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: tokens.surfaceRaised,
          color: tokens.text,
          border: '1px solid #363c4d',
          fontSize: '0.8125rem',
          lineHeight: 1.6,
        },
      },
    },
  },
});
