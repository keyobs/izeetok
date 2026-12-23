import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { buildApp } from '../src/buildApp.js';
import type { Authentication, SessionTokens } from '../src/auth/authentication.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { EmailAlreadyExistsError } from '../src/users/userRepository.js';

const origin = 'http://localhost:5173';
const input = { email: 'alice@example.test', password: 'A long passphrase for Alice', name: 'Alice' };
const user = { id: '33333333-3333-4333-8333-333333333333', email: input.email, name: 'Alice', isAdmin: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
const tokens: SessionTokens = {
  accessToken: randomBytes(32).toString('base64url'), refreshToken: randomBytes(32).toString('base64url'),
  accessExpiresAt: new Date(Date.now() + 900_000), refreshExpiresAt: new Date(Date.now() + 86_400_000),
  sessionExpiresAt: new Date(Date.now() + 30 * 86_400_000),
};
const setup = (t: TestContext, overrides: Partial<Authentication> = {}, production = false, authenticated = false) => {
  const calls: { method: string; input: unknown }[] = [];
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null },
    corsOrigins: [origin], checkDatabase: async () => {},
    authentication: {
      register: async (value) => { calls.push({ method: 'register', input: value }); return { user, tokens }; },
      login: async (value) => { calls.push({ method: 'login', input: value }); return { user, tokens }; },
      refresh: async (value) => { calls.push({ method: 'refresh', input: value }); return tokens; },
      logout: async (...value) => { calls.push({ method: 'logout', input: value }); },
      changePassword: async (userId, value) => { calls.push({ method: 'changePassword', input: { userId, ...value } }); return true; },
      changeEmail: async (userId, value) => { calls.push({ method: 'changeEmail', input: { userId, ...value } }); return true; },
      ...overrides,
    },
    userManagement: {
      accessCookieName: production ? '__Host-access_token' : 'access_token',
      sessions: { findPrincipal: async () => authenticated ? {
        userId: user.id, isAdmin: false,
        accessExpiresAt: tokens.accessExpiresAt.toISOString(), sessionExpiresAt: tokens.sessionExpiresAt.toISOString(),
      } : null },
      users: { create: async () => user, list: async () => [], byId: async () => user, update: async () => user, delete: async () => true },
    },
  });
  t.after(() => app.close());
  return { app, calls };
};

test('password hashing is salted, verifies correctly and rejects malformed hashes', async () => {
  const first = await hashPassword(input.password);
  const second = await hashPassword(input.password);
  assert.notEqual(first, second);
  assert.ok(!first.includes(input.password));
  assert.equal(await verifyPassword(input.password, first), true);
  assert.equal(await verifyPassword('A different long password', first), false);
  assert.equal(await verifyPassword(input.password, 'scrypt-v1$invalid$hash'), false);
  assert.equal(await verifyPassword(input.password, ''), false);
});

test('public registration issues protected cookies and returns only the public profile', async (t) => {
  const { app, calls } = setup(t, {}, true);
  const response = await app.inject({ method: 'POST', url: '/auth/register', headers: { origin }, payload: input });
  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.json(), user);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['x-access-expires-at'], tokens.accessExpiresAt.toISOString());
  assert.equal(response.headers['x-session-expires-at'], tokens.sessionExpiresAt.toISOString());
  assert.ok(!Number.isNaN(Date.parse(String(response.headers['x-server-time']))));
  assert.deepEqual(calls, [{ method: 'register', input }]);
  const cookies = response.headers['set-cookie'];
  assert.ok(Array.isArray(cookies));
  assert.ok(cookies.some((value) => value.startsWith('__Host-access_token=')));
  assert.ok(cookies.some((value) => value.startsWith('__Host-refresh_token=')));
  assert.ok(cookies.every((value) => value.includes('Secure') && value.includes('HttpOnly') && value.includes('SameSite=Lax') && value.includes('Path=/') && !value.includes('Domain=')));
});

test('session inspection exposes the current profile and safe metadata only to authenticated callers', async (t) => {
  const { app } = setup(t, {}, false, true);
  const response = await app.inject({ url: '/auth/session', headers: { origin, cookie: `access_token=${tokens.accessToken}` } });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), user);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['x-access-expires-at'], tokens.accessExpiresAt.toISOString());
  assert.equal(response.headers['x-session-expires-at'], tokens.sessionExpiresAt.toISOString());
  assert.match(String(response.headers['access-control-expose-headers']).toLowerCase(), /x-access-expires-at/);
  assert.equal(response.headers['set-cookie'], undefined);
  assert.equal((await app.inject('/auth/session')).statusCode, 204);
});

test('anonymous session inspection returns no content or cookies in both environments', async (t) => {
  for (const production of [false, true]) {
    const { app, calls } = setup(t, {}, production);
    const response = await app.inject('/auth/session');
    assert.equal(response.statusCode, 204);
    assert.equal(response.body, '');
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal(response.headers['set-cookie'], undefined);
    assert.deepEqual(calls, []);
    const refreshName = production ? '__Host-refresh_token' : 'refresh_token';
    const expired = await app.inject({ url: '/auth/session', headers: { cookie: `${refreshName}=${tokens.refreshToken}` } });
    assert.equal(expired.statusCode, 401);
    const accessName = production ? '__Host-access_token' : 'access_token';
    const invalid = await app.inject({ url: '/auth/session', headers: { cookie: `${accessName}=${tokens.accessToken}` } });
    assert.equal(invalid.statusCode, 401);
  }
});

test('registration rejects weak passwords and injected privileges before calling storage', async (t) => {
  const { app, calls } = setup(t);
  const invalid = [
    { ...input, password: '1234567' }, { ...input, password: 'x'.repeat(129) },
    { ...input, isAdmin: true }, { ...input, id: user.id }, { ...input, sessions: {} },
    { ...input, email: 'invalid' }, { ...input, name: '  ' },
  ];
  for (const [index, payload] of invalid.entries()) {
    assert.equal((await app.inject({ method: 'POST', url: '/auth/register', headers: { origin }, payload, remoteAddress: `127.0.0.${index + 1}` })).statusCode, 400);
  }
  assert.equal(calls.length, 0);
});

test('registration accepts an eight-character password', async (t) => {
  const { app } = setup(t);
  const response = await app.inject({ method: 'POST', url: '/auth/register', headers: { origin }, payload: { ...input, password: 'Rivage42' } });
  assert.equal(response.statusCode, 201);
});

test('all authentication mutations reject missing and untrusted origins', async (t) => {
  const { app, calls } = setup(t);
  for (const url of ['/auth/register', '/auth/login', '/auth/refresh', '/auth/logout']) {
    for (const headers of [{}, { origin: 'https://evil.example' }]) {
      assert.equal((await app.inject({ method: 'POST', url, headers, payload: input })).statusCode, 403);
    }
  }
  assert.equal(calls.length, 0);
});

test('duplicate registration returns 409 and invalid login returns generic 401 without cookies', async (t) => {
  const { app } = setup(t, { register: async () => { throw new EmailAlreadyExistsError(); }, login: async () => null });
  const duplicate = await app.inject({ method: 'POST', url: '/auth/register', headers: { origin }, payload: input });
  assert.equal(duplicate.statusCode, 409);
  assert.equal(duplicate.headers['set-cookie'], undefined);
  const denied = await app.inject({ method: 'POST', url: '/auth/login', headers: { origin }, payload: { email: input.email, password: 'wrong' } });
  assert.equal(denied.statusCode, 401);
  assert.deepEqual(denied.json(), { error: 'Invalid credentials' });
  assert.equal(denied.headers['set-cookie'], undefined);
});

test('refresh takes its token only from the cookie, and logout clears both cookies', async (t) => {
  const { app, calls } = setup(t);
  const refresh = await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: `refresh_token=${tokens.refreshToken}` } });
  assert.equal(refresh.statusCode, 204);
  assert.equal(refresh.body, '');
  assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin }, payload: { refreshToken: tokens.refreshToken } })).statusCode, 401);
  const logout = await app.inject({ method: 'POST', url: '/auth/logout', headers: { origin, cookie: `access_token=${tokens.accessToken}; refresh_token=${tokens.refreshToken}` } });
  assert.equal(logout.statusCode, 204);
  assert.deepEqual(calls, [{ method: 'refresh', input: tokens.refreshToken }, { method: 'logout', input: [tokens.accessToken, tokens.refreshToken] }]);
  assert.ok(Array.isArray(logout.headers['set-cookie']));
  assert.ok(logout.headers['set-cookie'].every((value) => value.includes('=;')));
});

test('authentication attempts are rate limited before calling storage', async (t) => {
  const { app, calls } = setup(t, { login: async () => { calls.push({ method: 'denied', input: null }); return null; } });
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal((await app.inject({ method: 'POST', url: '/auth/login', headers: { origin }, payload: { email: input.email, password: 'wrong' } })).statusCode, 401);
  }
  const blocked = await app.inject({ method: 'POST', url: '/auth/login', headers: { origin }, payload: { email: input.email, password: 'wrong' } });
  assert.equal(blocked.statusCode, 429);
  assert.equal(calls.length, 10);
  assert.ok(blocked.headers['retry-after']);
});

test('password change uses the session identity and clears both cookies after success', async (t) => {
  const { app, calls } = setup(t, {}, true, true);
  const payload = { currentPassword: input.password, newPassword: 'A different long passphrase' };
  const response = await app.inject({ method: 'PATCH', url: '/users/me/password',
    headers: { origin, cookie: `__Host-access_token=${tokens.accessToken}`, 'x-user-id': 'another-user' }, payload });
  assert.equal(response.statusCode, 204);
  assert.equal(response.body, '');
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.deepEqual(calls, [{ method: 'changePassword', input: { userId: user.id, ...payload } }]);
  assert.ok(Array.isArray(response.headers['set-cookie']));
  assert.ok(response.headers['set-cookie'].every((value) => value.includes('=;') && value.includes('HttpOnly') && value.includes('Secure')));
});

test('password change rejects bad current credentials without expiring the session', async (t) => {
  const { app } = setup(t, { changePassword: async () => false }, false, true);
  const response = await app.inject({ method: 'PATCH', url: '/users/me/password',
    headers: { origin, cookie: `access_token=${tokens.accessToken}` },
    payload: { currentPassword: 'wrong', newPassword: 'A different long passphrase' } });
  assert.equal(response.statusCode, 403);
  assert.equal(response.headers['set-cookie'], undefined);
});

test('password change requires a valid session and a trusted origin', async (t) => {
  const payload = { currentPassword: input.password, newPassword: 'A different long passphrase' };
  const { app, calls } = setup(t, {}, false, true);
  assert.equal((await app.inject({ method: 'PATCH', url: '/users/me/password', headers: { origin }, payload })).statusCode, 401);
  for (const otherOrigin of [undefined, 'https://evil.example']) {
    const response = await app.inject({ method: 'PATCH', url: '/users/me/password', payload,
      headers: { cookie: `access_token=${tokens.accessToken}`, ...(otherOrigin ? { origin: otherOrigin } : {}) } });
    assert.equal(response.statusCode, 403);
  }
  assert.equal(calls.length, 0);
});

test('password change validates length, confirmation policy and unknown fields before storage', async (t) => {
  const { app, calls } = setup(t, {}, false, true);
  const valid = { currentPassword: input.password, newPassword: 'A different long passphrase' };
  const invalid = [{ ...valid, newPassword: 'short' }, { ...valid, newPassword: 'x'.repeat(129) },
    { ...valid, currentPassword: '' }, { ...valid, currentPassword: 'x'.repeat(129) },
    { ...valid, newPassword: input.password }, { ...valid, userId: user.id }, { ...valid, isAdmin: true }, {}];
  for (const [index, payload] of invalid.entries()) {
    const response = await app.inject({ method: 'PATCH', url: '/users/me/password',
      headers: { origin, cookie: `access_token=${tokens.accessToken}` }, remoteAddress: `127.0.0.${index + 1}`, payload });
    assert.equal(response.statusCode, 400);
  }
  assert.equal(calls.length, 0);
});

test('password reauthentication is rate limited', async (t) => {
  const { app, calls } = setup(t, { changePassword: async () => false }, false, true);
  const request = { method: 'PATCH' as const, url: '/users/me/password', headers: { origin, cookie: `access_token=${tokens.accessToken}` },
    payload: { currentPassword: 'wrong', newPassword: 'A different long passphrase' } };
  for (let attempt = 0; attempt < 5; attempt++) assert.equal((await app.inject(request)).statusCode, 403);
  const response = await app.inject(request);
  assert.equal(response.statusCode, 429);
  assert.ok(response.headers['retry-after']);
  assert.equal(calls.length, 0);
});
