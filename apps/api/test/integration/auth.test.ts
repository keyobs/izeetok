import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createDatabase } from '@izeetok/database';
import { buildApp } from '../../src/buildApp.js';
import { createAuthentication } from '../../src/auth/authentication.js';
import { createSessionRepository } from '../../src/auth/sessionRepository.js';
import { createDrawRepository } from '../../src/draws/drawRepository.js';
import { createUserRepository } from '../../src/users/userRepository.js';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required for integration tests');
const origin = 'http://localhost:5173';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const readTokens = (cookies: { name: string; value: string }[]) => {
  const access = cookies.find((cookie) => cookie.name === 'access_token')?.value;
  const refresh = cookies.find((cookie) => cookie.name === 'refresh_token')?.value;
  assert.ok(access && refresh);
  return { access, refresh, cookie: `access_token=${access}; refresh_token=${refresh}` };
};

test('real PostgreSQL registration, own profile, session rotation/reuse and credential cascade', async () => {
  const database = createDatabase(connectionString);
  const email = `account-${randomUUID()}@example.test`;
  const otherEmail = `other-${randomUUID()}@example.test`;
  const credentials = { email, password: 'A long passphrase for integration' };
  const app = buildApp({
    draws: createDrawRepository(database), checkDatabase: async () => {}, corsOrigins: [origin],
    authentication: createAuthentication(database, (work) => database.$transaction(work)),
    userManagement: { users: createUserRepository(database), sessions: createSessionRepository(database), accessCookieName: 'access_token' },
  });
  const login = async () => {
    const response = await app.inject({ method: 'POST', url: '/auth/login', headers: { origin }, payload: credentials });
    assert.equal(response.statusCode, 200);
    return readTokens(response.cookies);
  };
  try {
    const registered = await app.inject({ method: 'POST', url: '/auth/register', headers: { origin }, payload: { ...credentials, email: email.toUpperCase(), name: ' Alice ' } });
    assert.equal(registered.statusCode, 201);
    const id = registered.json().id as string;
    assert.equal(registered.json().email, email);
    assert.equal(registered.json().name, 'Alice');
    assert.equal(registered.json().isAdmin, false);
    assert.deepEqual(Object.keys(registered.json()).sort(), ['createdAt', 'email', 'id', 'isAdmin', 'name', 'updatedAt']);
    const first = readTokens(registered.cookies);
    const stored = await database.passwordCredential.findUniqueOrThrow({ where: { userId: id } });
    assert.match(stored.passwordHash, /^scrypt-v1\$/);
    assert.notEqual(stored.passwordHash, credentials.password);
    const session = await database.authSession.findUniqueOrThrow({ where: { accessTokenHash: digest(first.access) } });
    const refresh = await database.refreshToken.findUniqueOrThrow({ where: { tokenHash: digest(first.refresh) } });
    assert.equal(refresh.sessionId, session.id);
    const serverTime = Date.parse(String(registered.headers['x-server-time']));
    const accessRemaining = session.accessTokenExpiresAt.getTime() - serverTime;
    const refreshRemaining = refresh.expiresAt.getTime() - serverTime;
    assert.ok(accessRemaining > 12 * 3_600_000 - 5000 && accessRemaining <= 12 * 3_600_000);
    assert.ok(refreshRemaining > 5 * 86_400_000 - 5000 && refreshRemaining <= 5 * 86_400_000);
    assert.notEqual(session.accessTokenHash, first.access);
    assert.equal((await app.inject({ method: 'POST', url: '/auth/register', headers: { origin }, payload: credentials })).statusCode, 409);
    assert.equal(await database.passwordCredential.count({ where: { userId: id } }), 1);

    const headers = { origin, cookie: first.cookie };
    const inspected = await app.inject({ url: '/auth/session', headers });
    assert.equal(inspected.statusCode, 200);
    assert.equal(inspected.json().id, id);
    assert.equal(inspected.headers['x-access-expires-at'], session.accessTokenExpiresAt.toISOString());
    assert.equal((await app.inject({ url: '/users/me', headers })).json().id, id);
    const other = await database.user.create({ data: { email: otherEmail, name: 'Other' } });
    assert.equal((await app.inject({ url: `/users/${other.id}`, headers })).statusCode, 403);
    assert.equal((await app.inject({ method: 'PATCH', url: '/users/me', headers, payload: { name: ' Alice updated ' } })).statusCode, 200);
    assert.equal((await database.user.findUniqueOrThrow({ where: { id } })).name, 'Alice updated');
    assert.equal((await database.user.findUniqueOrThrow({ where: { id: other.id } })).name, 'Other');

    for (const payload of [{ ...credentials, password: 'wrong' }, { email: otherEmail, password: credentials.password }]) {
      const denied = await app.inject({ method: 'POST', url: '/auth/login', headers: { origin }, payload });
      assert.equal(denied.statusCode, 401);
      assert.deepEqual(denied.json(), { error: 'Invalid credentials' });
    }

    const rotated = await app.inject({ method: 'POST', url: '/auth/refresh', headers });
    assert.equal(rotated.statusCode, 204);
    const second = readTokens(rotated.cookies);
    assert.notEqual(second.access, first.access);
    assert.notEqual(second.refresh, first.refresh);
    assert.ok((await database.refreshToken.findUniqueOrThrow({ where: { id: refresh.id } })).usedAt);
    assert.equal((await app.inject({ url: '/users/me', headers })).statusCode, 401);
    assert.equal((await app.inject({ url: '/users/me', headers: { cookie: second.cookie } })).statusCode, 200);
    // A consumed refresh token revokes the entire session, including its newer token.
    assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', headers })).statusCode, 401);
    assert.ok((await database.authSession.findUniqueOrThrow({ where: { id: session.id } })).revokedAt);
    assert.equal((await app.inject({ url: '/users/me', headers: { cookie: second.cookie } })).statusCode, 401);
    assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: second.cookie } })).statusCode, 401);

    const concurrent = await login();
    const raced = await Promise.all([0, 1].map(() => app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: concurrent.cookie } })));
    assert.deepEqual(raced.map((response) => response.statusCode).sort(), [204, 401]);
    const winning = readTokens(raced.find((response) => response.statusCode === 204)!.cookies);
    assert.equal((await app.inject({ url: '/users/me', headers: { cookie: winning.cookie } })).statusCode, 401);

    const limited = await login();
    const absoluteEnd = new Date(Date.now() + 60_000);
    await database.authSession.update({
      where: { accessTokenHash: digest(limited.access) },
      data: { accessTokenExpiresAt: absoluteEnd, expiresAt: absoluteEnd },
    });
    const capped = await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: limited.cookie } });
    assert.equal(capped.statusCode, 204);
    const cappedTokens = readTokens(capped.cookies);
    const cappedSession = await database.authSession.findUniqueOrThrow({ where: { accessTokenHash: digest(cappedTokens.access) } });
    const cappedRefresh = await database.refreshToken.findUniqueOrThrow({ where: { tokenHash: digest(cappedTokens.refresh) } });
    assert.equal(cappedSession.accessTokenExpiresAt.getTime(), absoluteEnd.getTime());
    assert.equal(cappedRefresh.expiresAt.getTime(), absoluteEnd.getTime());
    assert.equal((await app.inject({ method: 'POST', url: '/auth/logout', headers: { origin, cookie: cappedTokens.cookie } })).statusCode, 204);
    assert.equal((await app.inject({ url: '/users/me', headers: { cookie: cappedTokens.cookie } })).statusCode, 401);
    assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: cappedTokens.cookie } })).statusCode, 401);

    const expired = await login();
    await database.refreshToken.update({ where: { tokenHash: digest(expired.refresh) }, data: {
      createdAt: new Date(Date.now() - 172_800_000), expiresAt: new Date(Date.now() - 86_400_000),
    } });
    assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: expired.cookie } })).statusCode, 401);

    const beforePasswordChange = [await login(), await login()];
    const changeHeaders = { origin, cookie: beforePasswordChange[0]!.cookie };
    const newPassword = 'A replacement passphrase for integration';
    const passwordUpdate = (currentPassword: string, replacement = newPassword) => app.inject({
      method: 'PATCH', url: '/users/me/password', headers: changeHeaders,
      payload: { currentPassword, newPassword: replacement },
    });
    assert.equal((await passwordUpdate('wrong')).statusCode, 403);
    assert.equal((await app.inject({ url: '/users/me', headers: changeHeaders })).statusCode, 200);
    const changed = await passwordUpdate(credentials.password);
    assert.equal(changed.statusCode, 204);
    assert.ok(changed.cookies.every((cookie) => cookie.value === ''));
    assert.notEqual((await database.passwordCredential.findUniqueOrThrow({ where: { userId: id } })).passwordHash, stored.passwordHash);
    assert.equal(await database.authSession.count({ where: { userId: id, revokedAt: null } }), 0);
    for (const previous of beforePasswordChange) {
      assert.equal((await app.inject({ url: '/users/me', headers: { cookie: previous.cookie } })).statusCode, 401);
      assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh', headers: { origin, cookie: previous.cookie } })).statusCode, 401);
    }
    assert.equal((await app.inject({ method: 'POST', url: '/auth/login', headers: { origin }, payload: credentials })).statusCode, 401);
    credentials.password = newPassword;

    const final = await login();
    const sessionIds = (await database.authSession.findMany({ where: { userId: id }, select: { id: true } })).map((row) => row.id);
    const removed = await app.inject({ method: 'DELETE', url: '/users/me', headers: { origin, cookie: final.cookie } });
    assert.equal(removed.statusCode, 204);
    assert.equal(await database.passwordCredential.count({ where: { userId: id } }), 0);
    assert.equal(await database.authSession.count({ where: { userId: id } }), 0);
    assert.equal(await database.refreshToken.count({ where: { sessionId: { in: sessionIds } } }), 0);
    assert.equal((await app.inject({ url: '/users/me', headers: { cookie: final.cookie } })).statusCode, 401);
    assert.equal(await database.user.count({ where: { id: other.id } }), 1);
  } finally {
    await app.close();
    // Real transactions are committed to exercise concurrent refresh and revocation.
    try { await database.user.deleteMany({ where: { email: { in: [email, otherEmail] } } }); }
    finally { await database.$disconnect(); }
  }
});

test('an old-password login cannot create a session after password replacement', { timeout: 20_000 }, async () => {
  const database = createDatabase(connectionString);
  const email = `password-race-${randomUUID()}@example.test`;
  const auth = createAuthentication(database, (work) => database.$transaction(work));
  let releaseLogin = () => {};
  let markLoginReady = () => {};
  const loginGate = new Promise<void>((resolve) => { releaseLogin = resolve; });
  const loginReady = new Promise<void>((resolve) => { markLoginReady = resolve; });
  try {
    const account = await auth.register({ email, password: 'Original password for race test' });
    const racingAuth = createAuthentication(database, async (work) => {
      // Pause after successful old-password verification, before session creation.
      markLoginReady();
      await loginGate;
      return database.$transaction(work);
    });
    const pendingLogin = racingAuth.login({ email, password: 'Original password for race test' });
    await loginReady;
    assert.equal(await auth.changePassword(account.user.id, {
      currentPassword: 'Original password for race test', newPassword: 'Replacement password for race test',
    }), true);
    releaseLogin();
    assert.equal(await pendingLogin, null);
    assert.equal(await database.authSession.count({ where: { userId: account.user.id, revokedAt: null } }), 0);
    assert.ok(await auth.login({ email, password: 'Replacement password for race test' }));
  } finally {
    releaseLogin();
    try { await database.user.deleteMany({ where: { email } }); }
    finally { await database.$disconnect(); }
  }
});
