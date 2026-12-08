// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountFixture as account, sessionResponse } from '../../../testing/authFixtures.ts';
import { AuthClient, AuthenticationError, SessionChangedError, SessionExpiredError } from '../authClient.ts';
import { LOGOUT_PENDING_KEY } from '../sessionCoordination.ts';
import { HOUR_MS, readSessionDeadline, refreshDelay } from '../sessionPolicy.ts';

const clients: AuthClient[] = [];
const makeClient = (fetcher: typeof fetch, onClearSession = vi.fn()) => {
  const client = new AuthClient({ fetcher, onClearSession }); clients.push(client); return client;
};
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
};
const credentials = { email: account.email, password: 'Rivage42' };
const unauthorized = () => new Response('{}', { status: 401 });
beforeEach(() => { localStorage.clear(); vi.stubGlobal('BroadcastChannel', undefined); });
afterEach(() => {
  clients.splice(0).forEach((client) => client.stop());
  vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear();
});

describe('session policy', () => {
  it('uses server time, schedules T-1h or T/2, and does not extend an absolute deadline', () => {
    const response = sessionResponse(account, Date.now() + 12 * HOUR_MS);
    const skewedNow = Date.now() + 7 * HOUR_MS;
    const session = readSessionDeadline(response, skewedNow)!;
    expect(session.accessExpiresAt - skewedNow).toBeCloseTo(12 * HOUR_MS, -2);
    expect(refreshDelay({ accessExpiresAt: 12 * HOUR_MS, sessionExpiresAt: 24 * HOUR_MS }, 0)).toBe(11 * HOUR_MS);
    expect(refreshDelay({ accessExpiresAt: HOUR_MS, sessionExpiresAt: 24 * HOUR_MS }, 0)).toBe(HOUR_MS / 2);
    expect(refreshDelay({ accessExpiresAt: HOUR_MS, sessionExpiresAt: HOUR_MS }, 0)).toBeNull();
    expect(readSessionDeadline(new Response('{}'), Date.now())).toBeNull();
  });
});

it('restores an existing cookie session with the current user and server deadlines', async () => {
  const fetcher = vi.fn().mockImplementation(async () => sessionResponse());
  const client = makeClient(fetcher);
  await client.reloadUser();
  expect(client.getSnapshot()).toMatchObject({ status: 'authenticated', user: account });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith('/api/auth/session', expect.objectContaining({ credentials: 'include' }));
  expect(JSON.stringify(localStorage)).not.toContain(credentials.password);
});

it('keeps anonymous visitors anonymous without expiring or clearing public caches', async () => {
  const clear = vi.fn();
  const fetcher = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
  const client = makeClient(fetcher, clear);
  await client.reloadUser();
  expect(client.getSnapshot()).toMatchObject({ status: 'anonymous', user: null, logoutReason: null });
  expect(clear).not.toHaveBeenCalled();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('does not refresh when cookies disappeared before acquiring the session lock', async () => {
  const clear = vi.fn();
  const fetcher = vi.fn().mockImplementation(async (url: string) => url.endsWith('/auth/login')
    ? sessionResponse() : new Response(null, { status: 204 }));
  const client = makeClient(fetcher, clear);
  await client.login(credentials);
  expect(await client.refreshSession()).toBe(false);
  expect(client.getSnapshot()).toMatchObject({ status: 'anonymous', user: null, logoutReason: 'expired', isRefreshing: false });
  expect(clear).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/auth/login', '/api/auth/session']);
});

it('restores an expired cookie session through one refresh', async () => {
  let refreshed = false;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/refresh')) { refreshed = true; return new Response(null, { status: 204 }); }
    return refreshed ? sessionResponse() : unauthorized();
  });
  const client = makeClient(fetcher);
  await client.reloadUser();
  expect(client.getSnapshot()).toMatchObject({ status: 'authenticated', user: account });
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('refreshes a restored cookie immediately when less than an hour remains', async () => {
  let accessEnd = Date.now() + 30 * 60_000;
  const absolute = Date.now() + 30 * 86_400_000;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/refresh')) { accessEnd = Date.now() + 12 * HOUR_MS; return new Response(null, { status: 204 }); }
    return sessionResponse(account, accessEnd, absolute);
  });
  const client = makeClient(fetcher);
  await client.reloadUser();
  expect(client.getSnapshot().user).toEqual(account);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('shares a refresh and ignores a delayed 401 from before that refresh', async () => {
  let refreshed = false;
  let oneReads = 0;
  let twoReads = 0;
  const late = deferred<Response>();
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/session')) return refreshed ? sessionResponse() : unauthorized();
    if (url.endsWith('/auth/refresh')) { refreshed = true; return new Response(null, { status: 204 }); }
    if (url.endsWith('/one')) return ++oneReads === 1 ? unauthorized() : new Response('{}');
    if (url.endsWith('/two')) return ++twoReads === 1 ? late.promise : new Response('{}');
    throw new Error(url);
  });
  const client = makeClient(fetcher);
  await client.login(credentials);
  const first = client.apiFetch('/one');
  const second = client.apiFetch('/two');
  expect((await first).status).toBe(200);
  late.resolve(unauthorized());
  expect((await second).status).toBe(200);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
  expect(client.getSnapshot().status).toBe('authenticated');
});

it('recovers concurrent 401 requests through a single refresh POST', async () => {
  let refreshed = false;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/session')) return refreshed ? sessionResponse() : unauthorized();
    if (url.endsWith('/auth/refresh')) { refreshed = true; return new Response(null, { status: 204 }); }
    return refreshed ? new Response('{}') : unauthorized();
  });
  const client = makeClient(fetcher); await client.login(credentials);
  const responses = await Promise.all([client.apiFetch('/one'), client.apiFetch('/two')]);
  expect(responses.every((response) => response.ok)).toBe(true);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it.each([401, 503])('does not retry a failed refresh (%s) and clears the session', async (status) => {
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/refresh')) return new Response('{}', { status });
    return unauthorized();
  });
  const client = makeClient(fetcher); await client.login(credentials);
  await expect(client.apiFetch('/private')).rejects.toBeInstanceOf(SessionExpiredError);
  expect(client.getSnapshot()).toMatchObject({ user: null, status: 'anonymous', logoutReason: 'expired' });
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('replays at most once and expires the session when the replay is still unauthorized', async () => {
  let refreshed = false;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/session')) return refreshed ? sessionResponse() : unauthorized();
    if (url.endsWith('/auth/refresh')) { refreshed = true; return new Response(null, { status: 204 }); }
    return unauthorized();
  });
  const client = makeClient(fetcher); await client.login(credentials);
  await expect(client.apiFetch('/private')).rejects.toBeInstanceOf(SessionExpiredError);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/private'))).toHaveLength(2);
});

it('does not retry a refresh whose response is lost after possible token consumption', async () => {
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/refresh')) throw new TypeError('Network failure');
    return unauthorized();
  });
  const client = makeClient(fetcher); await client.login(credentials);
  await expect(client.apiFetch('/private')).rejects.toBeInstanceOf(SessionExpiredError);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('does not refresh a credentials error or an authenticated 403', async () => {
  const fetcher = vi.fn().mockImplementation(async () => unauthorized());
  const client = makeClient(fetcher);
  await expect(client.login(credentials)).rejects.toBeInstanceOf(AuthenticationError);
  expect(fetcher).toHaveBeenCalledTimes(1);
  fetcher.mockImplementation(async () => new Response('{}', { status: 403 }));
  expect((await client.apiFetch('/admin')).status).toBe(403);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('does not let a refresh started before logout restore the account or overwrite logout cookies', async () => {
  const rotation = deferred<Response>();
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/refresh')) return rotation.promise;
    if (url.endsWith('/auth/logout')) return new Response(null, { status: 204 });
    return unauthorized();
  });
  const client = makeClient(fetcher); await client.login(credentials);
  const refresh = client.refreshSession();
  await vi.waitFor(() => expect(fetcher.mock.calls.some(([url]) => url.endsWith('/auth/refresh'))).toBe(true));
  const logout = client.logout();
  expect(client.getSnapshot().user).toBeNull();
  expect(fetcher.mock.calls.some(([url]) => url.endsWith('/auth/logout'))).toBe(false);
  rotation.resolve(new Response(null, { status: 204 }));
  expect(await refresh).toBe(false);
  expect(await logout).toBe(true);
  expect(client.getSnapshot()).toMatchObject({ user: null, logoutReason: 'manual', isSigningOut: false });
});

it('rejects a late response belonging to a previous user', async () => {
  const late = deferred<Response>();
  const secondUser = { ...account, id: 'second-user', email: 'second@example.test' };
  let logins = 0;
  const fetcher = vi.fn().mockImplementation(async (url: string) => url.endsWith('/auth/login')
    ? sessionResponse(++logins === 1 ? account : secondUser) : late.promise);
  const client = makeClient(fetcher); await client.login(credentials);
  const old = client.apiFetch('/private');
  const rejected = expect(old).rejects.toBeInstanceOf(SessionChangedError);
  await client.login({ ...credentials, email: secondUser.email });
  late.resolve(new Response('{}'));
  await rejected;
  expect(client.getSnapshot().user).toEqual(secondUser);
});

it('keeps a durable pending-logout marker after a server failure and does not restore its old cookie on reload', async () => {
  const fetcher = vi.fn().mockImplementation(async (url: string) => url.endsWith('/auth/login') ? sessionResponse() : new Response('{}', { status: 503 }));
  const client = makeClient(fetcher); await client.login(credentials);
  expect(await client.logout()).toBe(false);
  expect(client.getSnapshot().user).toBeNull();
  expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBe('1');
  const next = makeClient(fetcher); next.start();
  await vi.waitFor(() => expect(next.getSnapshot().isSigningOut).toBe(false));
  expect(next.getSnapshot().user).toBeNull();
  expect(fetcher.mock.calls.some(([url]) => url.endsWith('/auth/session'))).toBe(false);
});

it('renews proactively at T-1h and re-arms after rotation', async () => {
  vi.useFakeTimers();
  let accessEnd = Date.now() + 12 * HOUR_MS;
  const absolute = Date.now() + 30 * 86_400_000;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/refresh')) { accessEnd = Date.now() + 12 * HOUR_MS; return new Response(null, { status: 204 }); }
    return sessionResponse(account, accessEnd, absolute);
  });
  const client = makeClient(fetcher); client.start();
  await client.reloadUser();
  await vi.advanceTimersByTimeAsync(11 * HOUR_MS);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(11 * HOUR_MS);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(2);
});

it('checks the session after a suspended tab wakes with less than one hour remaining', async () => {
  vi.useFakeTimers();
  const started = Date.now();
  let accessEnd = started + 12 * HOUR_MS;
  const absolute = started + 30 * 86_400_000;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/refresh')) { accessEnd = Date.now() + 12 * HOUR_MS; return new Response(null, { status: 204 }); }
    return sessionResponse(account, accessEnd, absolute);
  });
  const client = makeClient(fetcher); client.start(); await client.reloadUser();
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  vi.setSystemTime(started + 11.5 * HOUR_MS);
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(1);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('waits offline without clearing the user, then resumes with one refresh when online', async () => {
  let refreshed = false;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/login')) return sessionResponse();
    if (url.endsWith('/auth/refresh')) { refreshed = true; return new Response(null, { status: 204 }); }
    return refreshed ? sessionResponse() : unauthorized();
  });
  const client = makeClient(fetcher); await client.login(credentials);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const refresh = client.refreshSession();
  await Promise.resolve();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(client.getSnapshot().user).toEqual(account);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  window.dispatchEvent(new Event('online'));
  expect(await refresh).toBe(true);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('expires at the absolute deadline without refreshing a token that cannot be extended', async () => {
  vi.useFakeTimers();
  const end = Date.now() + HOUR_MS;
  const fetcher = vi.fn().mockImplementation(async () => sessionResponse(account, end, end));
  const client = makeClient(fetcher); client.start(); await client.reloadUser();
  await vi.advanceTimersByTimeAsync(HOUR_MS);
  expect(client.getSnapshot()).toMatchObject({ status: 'anonymous', user: null, logoutReason: 'expired' });
  expect(fetcher.mock.calls.some(([url]) => url.endsWith('/auth/refresh'))).toBe(false);
});

it('rechecks shared cookies under the lock so two runtimes do not rotate twice', async () => {
  let accessEnd = Date.now() + 30 * 60_000;
  const absolute = Date.now() + 30 * 86_400_000;
  const fetcher = vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/refresh')) { accessEnd = Date.now() + 12 * HOUR_MS; return new Response(null, { status: 204 }); }
    return sessionResponse(account, accessEnd, absolute);
  });
  const first = makeClient(fetcher); const second = makeClient(fetcher);
  await Promise.all([first.reloadUser(), second.reloadUser()]);
  expect(await Promise.all([first.refreshSession('timer'), second.refreshSession('timer')])).toEqual([true, true]);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
});
