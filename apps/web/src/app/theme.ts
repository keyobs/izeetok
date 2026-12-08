import { createTheme } from '@mui/material/styles';

// MUI theme mirroring the design tokens declared in index.css. MUI needs
// concrete colors (it derives hover/disabled shades from them), so the token
// values are duplicated here rather than referenced through var(--...).
// Keep both in sync until the theme rework lands. Like index.css, dark is the
// reference and light follows prefers-color-scheme.
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: {
    dark: {
      palette: {
        primary: { main: '#7dd3fc' },
        secondary: { main: '#b9a3fb' },
        success: { main: '#5fe0b5' },
        warning: { main: '#fbbf6b' },
        error: { main: '#f2707d' },
        background: { default: '#0a0c11', paper: '#12151d' },
        text: { primary: '#e6e8ee', secondary: '#8b92a5' },
        divider: '#262b38',
      },
    },
    light: {
      palette: {
        primary: { main: '#3a7ecf' },
        secondary: { main: '#7250c9' },
        success: { main: '#12886b' },
        warning: { main: '#c9791f' },
        error: { main: '#d4394b' },
        background: { default: '#f6f7fb', paper: '#ffffff' },
        text: { primary: '#20232e', secondary: '#666e80' },
        divider: '#e2e5ec',
      },
    },
  },
  typography: {
    fontFamily: "'Inter', system-ui, 'Segoe UI', Roboto, sans-serif",
    button: { textTransform: 'none', fontWeight: 700 },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiSlider: {
      styleOverrides: {
        rail: { backgroundColor: 'var(--border-strong)', opacity: 1 },
        thumb: {
          width: 20,
          height: 20,
          backgroundColor: '#fff',
          border: '4px solid currentColor',
        },
      },
    },
  },
});
