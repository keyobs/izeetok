import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { queryClient } from './app/queryClient.ts';
import { router } from './app/router.tsx';
import { theme } from './app/theme.ts';
import EvaluatedGridProvider from './providers/EvaluatedGridProvider.tsx';
import AuthProvider from './features/auth/AuthProvider.tsx';

const App = () => {
  return (
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <EvaluatedGridProvider>
            <RouterProvider router={router} />
          </EvaluatedGridProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

export default App;
