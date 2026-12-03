import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { accountFixture, sessionResponse } from '../../../testing/authFixtures.ts';
import AuthProvider from '../AuthProvider.tsx';
import { useAuth } from '../AuthContext.ts';

const Consumer = ({ id }: { id: string }) => {
  const { user, status } = useAuth();
  return <output data-testid={id}>{status}:{user?.email ?? '-'}</output>;
};
const Logout = () => {
  const { logout } = useAuth();
  return <button type="button" onClick={() => { void logout(); }}>Déconnexion</button>;
};

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it('restores safely in StrictMode and shares the same user and logout between consumers', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => url.endsWith('/auth/logout')
    ? new Response(null, { status: 204 }) : sessionResponse()));
  const queryClient = new QueryClient();
  render(<StrictMode><QueryClientProvider client={queryClient}>
    <AuthProvider><Consumer id="navbar" /><Consumer id="feature" /><Logout /></AuthProvider>
  </QueryClientProvider></StrictMode>);
  const value = `authenticated:${accountFixture.email}`;
  await screen.findAllByText(value);
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith('/auth/session'))).toHaveLength(1);
  expect(screen.getByTestId('navbar')).toHaveTextContent(value);
  expect(screen.getByTestId('feature')).toHaveTextContent(value);
  queryClient.setQueryData(['private'], 'previous user');
  await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));
  expect(screen.getByTestId('navbar')).toHaveTextContent('anonymous:-');
  expect(screen.getByTestId('feature')).toHaveTextContent('anonymous:-');
  expect(queryClient.getQueryData(['private'])).toBeUndefined();
});

it('checks an anonymous visit only once in StrictMode without refreshing', async () => {
  const fetcher = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetcher);
  render(<StrictMode><QueryClientProvider client={new QueryClient()}>
    <AuthProvider><Consumer id="anonymous-navbar" /><Consumer id="anonymous-feature" /></AuthProvider>
  </QueryClientProvider></StrictMode>);
  await screen.findAllByText('anonymous:-');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith('/api/auth/session', expect.objectContaining({ credentials: 'include' }));
});
