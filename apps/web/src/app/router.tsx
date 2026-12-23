import { Navigate, createBrowserRouter } from 'react-router';
import AppLayout from './AppLayout.tsx';
import EvaluationPage from '../features/evaluation/EvaluationPage.tsx';
import DrawsPage from '../features/draws/DrawsPage.tsx';
import GeometrySkeleton from '../features/geometry/GeometrySkeleton.tsx';
import LaboratoryPage from '../features/laboratory/LaboratoryPage.tsx';
import DiscoverySkeleton from '../features/discovery/DiscoverySkeleton.tsx';
import SpikePage from '../sandbox/spike/SpikePage.tsx';
import LoginPage from '../features/auth/LoginPage.tsx';
import AccountPage from '../features/account/AccountPage.tsx';
import MyGridsPage from '../features/myGrids/MyGridsPage.tsx';
import DataLoadError from '../components/dataLoadError/DataLoadError.tsx';

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <AppLayout />,
      children: [
        { index: true, element: <Navigate to="/evaluation" replace /> },
        { path: 'login', element: <LoginPage /> },
        { path: 'account', element: <AccountPage /> },
        { path: 'mes-grilles', element: <MyGridsPage /> },
        { path: 'evaluation', element: <EvaluationPage /> },
        { path: 'draws', element: <DrawsPage /> },
        {
          path: 'geometry',
          lazy: async () => ({ Component: (await import('../features/geometry/GeometryPage.tsx')).default }),
          hydrateFallbackElement: <GeometrySkeleton showHeading />,
          errorElement: <DataLoadError onRetry={() => window.location.reload()} message="Impossible de charger cette page." />,
        },
        { path: 'laboratory', element: <LaboratoryPage /> },
        {
          path: 'discovery',
          lazy: async () => ({ Component: (await import('../features/discovery/DiscoveryPage.tsx')).default }),
          hydrateFallbackElement: <DiscoverySkeleton showHeading />,
          errorElement: <DataLoadError onRetry={() => window.location.reload()} message="Impossible de charger cette page." />,
        },
        { path: 'spike', element: <SpikePage /> },
      ],
    },
  ],
  { basename: import.meta.env.VITE_BASE_PATH || '/' },
);
