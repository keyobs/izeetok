import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { buildApp } from '../src/buildApp.js';
import type { GridRepository, SavedGridDto } from '../src/grids/gridRepository.js';
import { GridLimitError } from '../src/grids/gridRepository.js';

const ownId = '33333333-3333-4333-8333-333333333333';
const gridId = '44444444-4444-4444-8444-444444444444';
const headers = { origin: 'http://localhost:5173', cookie: `access_token=${randomBytes(32).toString('base64url')}` };
const grid: SavedGridDto = {
  id: gridId, name: null, numbers: [1, 2, 3, 4, 5], stars: [1, 2], isFavorite: false, isPlayed: false,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};
const setup = (t: TestContext, authenticated = true, overrides: Partial<GridRepository> = {}) => {
  const calls: unknown[] = [];
  const unavailable = async (): Promise<never> => { throw new Error('Unrelated user repository called'); };
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null },
    checkDatabase: async () => {}, corsOrigins: [headers.origin],
    userManagement: {
      accessCookieName: 'access_token',
      sessions: { findPrincipal: async () => authenticated ? { userId: ownId, isAdmin: false, accessExpiresAt: new Date(Date.now() + 60_000).toISOString(), sessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString() } : null },
      users: { list: unavailable, create: unavailable, update: unavailable, delete: unavailable, byId: unavailable },
    },
    grids: {
      find: async (...args) => { calls.push(args); return grid; },
      delete: async (...args) => { calls.push(args); return true; },
      list: async (...args) => { calls.push(args); return [grid]; },
      create: async (...args) => { calls.push(args); return { ...grid, ...args[1] }; },
      update: async (...args) => { calls.push(args); return { ...grid, ...args[2] }; },
      ...overrides,
    },
  });
  t.after(() => app.close());
  return { app, calls };
};

test('grid routes use the session owner and accept independent played/favorite flags', async (t) => {
  const { app, calls } = setup(t);
  const listed = await app.inject({ url: '/users/me/grids', headers });
  assert.equal(listed.statusCode, 200);
  assert.deepEqual(listed.json(), { items: [grid], hasMore: false });
  assert.equal(listed.headers['cache-control'], 'no-store');
  const payload = { numbers: grid.numbers, stars: grid.stars, name: 'Friday', isFavorite: true, isPlayed: true };
  assert.equal((await app.inject({ method: 'POST', url: '/users/me/grids', headers, payload })).statusCode, 201);
  const patched = await app.inject({ method: 'PATCH', url: `/users/me/grids/${gridId}`, headers, payload: { isFavorite: false, isPlayed: false } });
  assert.equal(patched.statusCode, 200);
  assert.equal(patched.json().isFavorite, false);
  assert.equal(patched.json().isPlayed, false);
  assert.deepEqual(calls, [[ownId, { limit: 21, offset: 0 }], [ownId, payload], [ownId, gridId, { isFavorite: false, isPlayed: false }]]);
});

test('all grid operations require authentication', async (t) => {
  const { app, calls } = setup(t, false);
  for (const [method, url, payload] of [['GET', '/users/me/grids', undefined], ['POST', '/users/me/grids', { numbers: grid.numbers, stars: grid.stars }], ['PATCH', `/users/me/grids/${gridId}`, { name: 'x' }]] as const) {
    assert.equal((await app.inject({ method, url, headers, payload })).statusCode, 401);
  }
  assert.equal(calls.length, 0);
});

test('mutations reject untrusted origins, extra properties and invalid grids before storage', async (t) => {
  const { app, calls } = setup(t);
  for (const origin of ['', 'https://untrusted.example']) {
    for (const method of ['POST', 'PATCH'] as const) {
      assert.equal((await app.inject({ method, url: `/users/me/grids${method === 'PATCH' ? `/${gridId}` : ''}`, headers: { ...headers, origin }, payload: { numbers: grid.numbers, stars: grid.stars } })).statusCode, 403);
    }
  }
  for (const payload of [
    {}, { numbers: [1, 1, 2, 3, 4], stars: [1, 2] }, { numbers: [0, 2, 3, 4, 5], stars: [1, 2] },
    { numbers: [1, 2, 3, 4, 51], stars: [1, 2] }, { numbers: grid.numbers, stars: [1, 13] },
    { numbers: grid.numbers, stars: grid.stars, userId: ownId }, { name: 'x'.repeat(81) },
    { isFavorite: {} }, { isPlayed: null }, { numbers: grid.numbers }, { stars: grid.stars },
  ]) {
    assert.equal((await app.inject({ method: 'PATCH', url: `/users/me/grids/${gridId}`, headers, payload })).statusCode, 400);
  }
  assert.equal((await app.inject({ method: 'PATCH', url: '/users/me/grids/invalid', headers, payload: { name: 'x' } })).statusCode, 400);
  for (const query of ['limit=0', 'limit=101', 'offset=-1', 'userId=other']) {
    assert.equal((await app.inject({ url: `/users/me/grids?${query}`, headers })).statusCode, 400);
  }
  assert.equal(calls.length, 0);
});

test('missing or foreign grids return the same 404 and bounded pagination reports more rows', async (t) => {
  const { app } = setup(t, true, { update: async () => null, list: async () => [grid, grid] });
  assert.equal((await app.inject({ method: 'PATCH', url: `/users/me/grids/${gridId}`, headers, payload: { name: 'x' } })).statusCode, 404);
  assert.deepEqual((await app.inject({ url: '/users/me/grids?limit=1&offset=2', headers })).json(), { items: [grid], hasMore: true });
});

test('lookup and removal use the session owner, enforce validation and preserve empty responses', async (t) => {
  const { app, calls } = setup(t);
  const input = { numbers: grid.numbers, stars: grid.stars };
  const found = await app.inject({ method: 'POST', url: '/users/me/grids/lookup', headers: { ...headers, 'x-user-id': 'another-user' }, payload: input });
  assert.equal(found.statusCode, 200);
  assert.deepEqual(found.json(), { item: grid });
  assert.equal(found.headers['cache-control'], 'no-store');
  const removed = await app.inject({ method: 'DELETE', url: `/users/me/grids/${gridId}`, headers });
  assert.equal(removed.statusCode, 204);
  assert.equal(removed.body, '');
  assert.deepEqual(calls, [[ownId, input], [ownId, gridId]]);
});

test('lookup and deletion reject anonymous, hostile origins, invalid IDs and injected owners', async (t) => {
  const { app, calls } = setup(t);
  for (const origin of ['', 'https://untrusted.example']) {
    assert.equal((await app.inject({ method: 'DELETE', url: `/users/me/grids/${gridId}`, headers: { ...headers, origin } })).statusCode, 403);
    assert.equal((await app.inject({ method: 'POST', url: '/users/me/grids/lookup', headers: { ...headers, origin }, payload: { numbers: grid.numbers, stars: grid.stars } })).statusCode, 403);
  }
  for (const payload of [{ numbers: [1, 1, 2, 3, 4], stars: grid.stars }, { numbers: grid.numbers, stars: grid.stars, userId: ownId }]) {
    assert.equal((await app.inject({ method: 'POST', url: '/users/me/grids/lookup', headers, payload })).statusCode, 400);
  }
  assert.equal((await app.inject({ method: 'DELETE', url: '/users/me/grids/invalid', headers })).statusCode, 400);
  assert.equal(calls.length, 0);
  const anonymous = setup(t, false);
  assert.equal((await anonymous.app.inject({ method: 'POST', url: '/users/me/grids/lookup', headers, payload: { numbers: grid.numbers, stars: grid.stars } })).statusCode, 401);
  assert.equal((await anonymous.app.inject({ method: 'DELETE', url: `/users/me/grids/${gridId}`, headers })).statusCode, 401);
  assert.equal(anonymous.calls.length, 0);
});

test('lookup absence is explicit and removal conceals missing or foreign IDs', async (t) => {
  const { app } = setup(t, true, { find: async () => null, delete: async () => false });
  const found = await app.inject({ method: 'POST', url: '/users/me/grids/lookup', headers, payload: { numbers: grid.numbers, stars: grid.stars } });
  assert.equal(found.statusCode, 200);
  assert.deepEqual(found.json(), { item: null });
  assert.equal((await app.inject({ method: 'DELETE', url: `/users/me/grids/${gridId}`, headers })).statusCode, 404);
});

test('favorites filter stays scoped to the owner and validates its value', async (t) => {
  const { app, calls } = setup(t);
  assert.equal((await app.inject({ url: '/users/me/grids?isFavorite=true', headers })).statusCode, 200);
  assert.deepEqual(calls, [[ownId, { limit: 21, offset: 0, isFavorite: true }]]);
  assert.equal((await app.inject({ url: '/users/me/grids?isFavorite=invalid', headers })).statusCode, 400);
});

test('creation returns a clear conflict at the owner limit while editing stays available', async (t) => {
  const { app } = setup(t, true, { create: async () => { throw new GridLimitError(); } });
  const response = await app.inject({ method: 'POST', url: '/users/me/grids', headers, payload: { numbers: grid.numbers, stars: grid.stars, isFavorite: true, isPlayed: true } });
  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.json(), { error: 'Saved grid limit reached', code: 'GRID_LIMIT_REACHED', limit: 50 });
  assert.equal((await app.inject({ method: 'PATCH', url: `/users/me/grids/${gridId}`, headers, payload: { isFavorite: true } })).statusCode, 200);
});
