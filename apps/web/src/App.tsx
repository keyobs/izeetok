import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { queryClient } from './app/queryClient.ts';
import { router } from './app/router.tsx';
import EvaluatedGridProvider from './providers/EvaluatedGridProvider.tsx';
import AuthProvider from './features/auth/AuthProvider.tsx';

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <EvaluatedGridProvider>
          <RouterProvider router={router} />
        </EvaluatedGridProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
