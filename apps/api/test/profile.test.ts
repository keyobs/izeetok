import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { buildApp } from '../src/buildApp.js';
import type { UserDto, UserRepository } from '../src/users/userRepository.js';

const ownId = '33333333-3333-4333-8333-333333333333';
const otherId = '44444444-4444-4444-8444-444444444444';
const token = randomBytes(32).toString('base64url');
const headers = { cookie: `access_token=${token}`, origin: 'http://localhost:5173' };
const ownUser: UserDto = {
  id: ownId, email: 'me@example.test', name: 'Me', isAdmin: false,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};
const setup = (t: TestContext, options: { authenticated?: boolean; users?: Partial<UserRepository>; cookieName?: string } = {}) => {
  const calls: { method: string; id: string; input?: unknown }[] = [];
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null },
    checkDatabase: async () => {}, corsOrigins: [headers.origin],
    userManagement: {
      accessCookieName: options.cookieName ?? 'access_token',
      sessions: { findPrincipal: async () => options.authenticated === false ? null : {
        userId: ownId, isAdmin: false, accessExpiresAt: new Date(Date.now() + 60_000).toISOString(), sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      } },
      users: {
        create: async () => { throw new Error('Profile routes must not create arbitrary users'); },
        list: async () => { throw new Error('Profile routes must not list users'); },
        byId: async (id) => { calls.push({ method: 'byId', id }); return ownUser; },
        update: async (id, input) => {
          calls.push({ method: 'update', id, input });
          return { ...ownUser, name: input.name === undefined ? ownUser.name : input.name };
        },
        delete: async (id) => { calls.push({ method: 'delete', id }); return true; },
        ...options.users,
      },
    },
  });
  t.after(() => app.close());
  return { app, calls };
};

test('ordinary users read and update only the profile identified by their session', async (t) => {
  const { app, calls } = setup(t);
  const response = await app.inject({ url: '/users/me', headers: { ...headers, 'x-user-id': otherId } });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), ownUser);
  assert.equal(response.headers['cache-control'], 'no-store');
  const patch = await app.inject({ method: 'PATCH', url: '/users/me', headers, payload: { name: 'New name' } });
  assert.equal(patch.statusCode, 200);
  assert.equal(patch.json().name, 'New name');
  assert.deepEqual(calls, [{ method: 'byId', id: ownId }, { method: 'update', id: ownId, input: { name: 'New name' } }]);
});

test('profile access requires a valid session, without requiring administrator privileges', async (t) => {
  const { app, calls } = setup(t, { authenticated: false });
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    const response = await app.inject({ method, url: '/users/me', headers, ...(method === 'PATCH' ? { payload: { name: 'New name' } } : {}) });
    assert.equal(response.statusCode, 401);
  }
  assert.equal(calls.length, 0);
});

test('ordinary users cannot access another profile or any admin CRUD operation', async (t) => {
  const { app, calls } = setup(t);
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    assert.equal((await app.inject({ method, url: `/users/${otherId}`, headers, ...(method === 'PATCH' ? { payload: { name: 'Hacked' } } : {}) })).statusCode, 403);
  }
  assert.equal((await app.inject({ url: '/users', headers })).statusCode, 403);
  assert.equal((await app.inject({ method: 'POST', url: '/users', headers, payload: { email: 'another@example.test' } })).statusCode, 403);
  assert.equal(calls.length, 0);
});

test('profile updates cannot change permissions, identity, email or nested relations', async (t) => {
  const { app, calls } = setup(t);
  for (const extra of [{ id: otherId }, { userId: otherId }, { isAdmin: true }, { email: 'new@example.test' }, { sessions: {} }, { grids: {} }]) {
    assert.equal((await app.inject({ method: 'PATCH', url: '/users/me', headers, payload: { name: 'Me', ...extra } })).statusCode, 400);
  }
  for (const payload of [{}, { name: '' }, { name: '   ' }, { name: 'a'.repeat(121) }]) {
    assert.equal((await app.inject({ method: 'PATCH', url: '/users/me', headers, payload })).statusCode, 400);
  }
  assert.equal(calls.length, 0);
  assert.equal((await app.inject({ method: 'PATCH', url: '/users/me', headers, payload: { name: null } })).statusCode, 200);
});

test('self-service writes reject missing or hostile origins', async (t) => {
  const { app, calls } = setup(t);
  for (const method of ['PATCH', 'DELETE'] as const) {
    for (const origin of [undefined, 'https://untrusted.example', 'null']) {
      const response = await app.inject({ method, url: '/users/me', headers: { cookie: headers.cookie, ...(origin ? { origin } : {}) }, ...(method === 'PATCH' ? { payload: { name: 'Me' } } : {}) });
      assert.equal(response.statusCode, 403);
    }
  }
  assert.equal(calls.length, 0);
});

test('self-deletion targets only the current user and clears both authentication cookies', async (t) => {
  const { app, calls } = setup(t);
  const response = await app.inject({ method: 'DELETE', url: '/users/me', headers });
  assert.equal(response.statusCode, 204);
  assert.equal(response.body, '');
  assert.deepEqual(calls, [{ method: 'delete', id: ownId }]);
  const cookies = response.headers['set-cookie'];
  assert.ok(Array.isArray(cookies));
  assert.ok(cookies.some((cookie) => cookie.startsWith('access_token=;') && cookie.includes('HttpOnly')));
  assert.ok(cookies.some((cookie) => cookie.startsWith('refresh_token=;')));
});

test('production cookie deletion preserves the __Host prefix requirements', async (t) => {
  const { app } = setup(t, { cookieName: '__Host-access_token' });
  const response = await app.inject({ method: 'DELETE', url: '/users/me', headers: { ...headers, cookie: `__Host-access_token=${token}` } });
  assert.equal(response.statusCode, 204);
  const cookies = response.headers['set-cookie'];
  assert.ok(Array.isArray(cookies));
  assert.ok(cookies.some((cookie) => cookie.startsWith('__Host-refresh_token=;')));
  assert.ok(cookies.every((cookie) => cookie.includes('Secure') && cookie.includes('Path=/') && !cookie.includes('Domain=')));
});

test('a concurrently removed profile produces 404, without clearing cookies on failed deletion', async (t) => {
  const { app } = setup(t, { users: { byId: async () => null, update: async () => null, delete: async () => false } });
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    const response = await app.inject({ method, url: '/users/me', headers, ...(method === 'PATCH' ? { payload: { name: 'Me' } } : {}) });
    assert.equal(response.statusCode, 404);
    assert.equal(response.headers['set-cookie'], undefined);
  }
});
