import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { buildApp } from '../src/buildApp.js';
import { EmailAlreadyExistsError } from '../src/users/userRepository.js';
import type { UserDto, UserRepository } from '../src/users/userRepository.js';
import type { SessionPrincipal } from '../src/auth/sessionRepository.js';

const adminId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const token = randomBytes(32).toString('base64url');
const headers = { cookie: `access_token=${token}`, origin: 'http://localhost:5173' };
const user: UserDto = {
  id: userId, email: 'alice@example.test', name: 'Alice', isAdmin: false,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

const setup = (t: TestContext, options: { principal?: SessionPrincipal | null; users?: Partial<UserRepository> } = {}) => {
  const calls: { method: string; input: unknown }[] = [];
  const lookups: string[] = [];
  const principal = Object.hasOwn(options, 'principal') ? options.principal ?? null : {
    userId: adminId, isAdmin: true, accessExpiresAt: new Date(Date.now() + 60_000).toISOString(), sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  };
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null },
    checkDatabase: async () => {},
    corsOrigins: ['http://localhost:5173'],
    userManagement: {
      accessCookieName: 'access_token',
      sessions: {
        findPrincipal: async (hash, now) => {
          assert.ok(now instanceof Date);
          lookups.push(hash);
          return principal;
        },
      },
      users: {
        create: async (input) => { calls.push({ method: 'create', input }); return user; },
        list: async (input) => { calls.push({ method: 'list', input }); return [user]; },
        byId: async (input) => { calls.push({ method: 'byId', input }); return user; },
        update: async (id, input) => {
          calls.push({ method: 'update', input: { id, ...input } });
          return { ...user, email: input.email ?? user.email, name: input.name === undefined ? user.name : input.name };
        },
        delete: async (input) => { calls.push({ method: 'delete', input }); return true; },
        ...options.users,
      },
    },
  });
  t.after(() => app.close());
  return { app, calls, lookups };
};

const requests = [
  { method: 'POST' as const, url: '/users', payload: { email: user.email } },
  { method: 'GET' as const, url: '/users' },
  { method: 'GET' as const, url: `/users/${userId}` },
  { method: 'PATCH' as const, url: `/users/${userId}`, payload: { name: 'Bob' } },
  { method: 'DELETE' as const, url: `/users/${userId}` },
];

test('every user CRUD route rejects unauthenticated and non-admin callers before data access', async (t) => {
  const missing = setup(t);
  for (const request of requests) assert.equal((await missing.app.inject(request)).statusCode, 401);
  assert.equal(missing.calls.length, 0);
  assert.equal(missing.lookups.length, 0);
  assert.equal((await missing.app.inject('/users')).headers['cache-control'], 'no-store');
  const ordinary = setup(t, { principal: { userId, isAdmin: false, accessExpiresAt: new Date(Date.now() + 60_000).toISOString(), sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString() } });
  for (const request of requests) assert.equal((await ordinary.app.inject({ ...request, headers })).statusCode, 403);
  assert.equal(ordinary.calls.length, 0);
});

test('only the hash of an opaque cookie token reaches the session repository', async (t) => {
  const { app, lookups } = setup(t);
  assert.equal((await app.inject({ url: '/users', headers })).statusCode, 200);
  assert.deepEqual(lookups, [createHash('sha256').update(token).digest('hex')]);
  assert.equal((await app.inject({ url: '/users', headers: { cookie: 'access_token=short' } })).statusCode, 401);
  assert.equal(lookups.length, 1);
  const invalid = setup(t, { principal: null });
  assert.equal((await invalid.app.inject({ url: '/users', headers })).statusCode, 401);
});

test('admin CRUD returns 201, paginated 200 responses and an empty 204 delete response', async (t) => {
  const { app, calls } = setup(t);
  const created = await app.inject({ ...requests[0], headers });
  assert.equal(created.statusCode, 201);
  assert.equal(created.headers.location, `/users/${userId}`);
  assert.equal(created.headers['cache-control'], 'no-store');
  assert.deepEqual(created.json(), user);
  const list = await app.inject({ url: '/users?limit=10&offset=20', headers });
  assert.deepEqual(list.json(), { items: [user], limit: 10, offset: 20 });
  assert.deepEqual(calls.find((call) => call.method === 'list')?.input, { limit: 10, offset: 20 });
  assert.deepEqual((await app.inject({ url: `/users/${userId}`, headers })).json(), user);
  const updated = await app.inject({ ...requests[3], headers });
  assert.equal(updated.statusCode, 200);
  assert.equal(updated.json().name, 'Bob');
  const removed = await app.inject({ ...requests[4], headers });
  assert.equal(removed.statusCode, 204);
  assert.equal(removed.body, '');
});

test('write operations require an exact trusted Origin, even with a valid admin session', async (t) => {
  const { app, calls } = setup(t);
  for (const request of [requests[0], requests[3], requests[4]]) {
    for (const origin of [undefined, 'null', 'https://untrusted.example', 'http://localhost:5173.evil.example']) {
      const response = await app.inject({ ...request, headers: { cookie: headers.cookie, ...(origin ? { origin } : {}) } });
      assert.equal(response.statusCode, 403);
    }
  }
  assert.equal(calls.length, 0);
});

test('isAdmin, identifiers and nested writes cannot be mass-assigned', async (t) => {
  const { app, calls } = setup(t);
  for (const extras of [{ isAdmin: true }, { id: adminId }, { role: 'admin' }, { sessions: { create: {} } }, { grids: { deleteMany: {} } }]) {
    assert.equal((await app.inject({ ...requests[0], headers, payload: { email: user.email, ...extras } })).statusCode, 400);
    assert.equal((await app.inject({ ...requests[3], headers, payload: { name: 'Bob', ...extras } })).statusCode, 400);
  }
  assert.equal(calls.length, 0);
});

test('invalid profile fields, IDs and pagination fail without reading or writing users', async (t) => {
  const { app, calls } = setup(t);
  for (const payload of [{}, { email: 'invalid' }, { email: null }, { name: '' }, { name: '   ' }, { name: 'a'.repeat(121) }]) {
    assert.equal((await app.inject({ ...requests[3], headers, payload })).statusCode, 400);
  }
  for (const url of ['/users/not-a-uuid', '/users?limit=101', '/users?offset=-1', '/users?unexpected=true']) {
    assert.equal((await app.inject({ url, headers })).statusCode, 400);
  }
  assert.equal(calls.length, 0);
});

test('missing users return 404 for reads, updates and deletes', async (t) => {
  const { app } = setup(t, { users: { byId: async () => null, update: async () => null, delete: async () => false } });
  for (const request of [requests[2], requests[3], requests[4]]) {
    assert.equal((await app.inject({ ...request, headers })).statusCode, 404);
  }
});

test('email conflicts are explicit 409 responses; unknown errors remain private', async (t) => {
  const conflict = setup(t, { users: {
    create: async () => { throw new EmailAlreadyExistsError(); },
    update: async () => { throw new EmailAlreadyExistsError(); },
  } });
  for (const request of [requests[0], requests[3]]) {
    const response = await conflict.app.inject({ ...request, headers });
    assert.equal(response.statusCode, 409);
    assert.deepEqual(response.json(), { error: 'Email already exists' });
  }
  const failed = setup(t, { users: { byId: async () => { throw new Error('private database information'); } } });
  const response = await failed.app.inject({ ...requests[2], headers });
  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.json(), { error: 'Internal server error' });
});

test('CORS preflight supports cookie-authenticated mutations without requiring a session', async (t) => {
  const { app, lookups } = setup(t);
  const response = await app.inject({ method: 'OPTIONS', url: '/users', headers: {
    origin: headers.origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type',
  } });
  assert.equal(response.statusCode, 204);
  assert.equal(response.headers['access-control-allow-origin'], headers.origin);
  assert.ok(String(response.headers['access-control-allow-methods']).includes('PATCH'));
  assert.equal(lookups.length, 0);
});
