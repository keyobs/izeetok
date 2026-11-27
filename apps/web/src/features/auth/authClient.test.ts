import { afterEach, expect, it, vi } from 'vitest';
import { getCurrentAccount } from './authClient.ts';

afterEach(() => { vi.unstubAllGlobals(); });

it('shares a refresh request between concurrent expired-session lookups', async () => {
  const account = { id: 'user-id', email: 'alice@example.test', name: null, isAdmin: false };
  let reads = 0;
  const fetchMock = vi.fn().mockImplementation(async (url: string) => {
    if (url === '/api/auth/refresh') return new Response(null, { status: 204 });
    reads++;
    return reads <= 2 ? new Response('{}', { status: 401 }) : new Response(JSON.stringify(account));
  });
  vi.stubGlobal('fetch', fetchMock);
  expect(await Promise.all([getCurrentAccount(), getCurrentAccount()])).toEqual([account, account]);
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
  expect(fetchMock.mock.calls.every(([, options]) => options.credentials === 'include')).toBe(true);
});

it('returns an anonymous account when refreshing fails without looping', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', fetchMock);
  expect(await getCurrentAccount()).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
