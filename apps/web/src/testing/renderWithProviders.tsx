import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { render } from '@testing-library/react';
import { theme } from '../app/theme.ts';
import EvaluatedGridProvider from '../providers/EvaluatedGridProvider.tsx';

export const renderWithProviders = (element: ReactElement) => {
  const queryClient = new QueryClient();
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <EvaluatedGridProvider>{element}</EvaluatedGridProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
};
