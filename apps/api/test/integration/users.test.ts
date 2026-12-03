import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createDatabase } from '@izeetok/database';
import { buildApp } from '../../src/buildApp.js';
import { createDrawRepository } from '../../src/draws/drawRepository.js';
import { createSessionRepository } from '../../src/auth/sessionRepository.js';
import { createUserRepository } from '../../src/users/userRepository.js';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required for integration tests');

test('real PostgreSQL user CRUD, session authorization and cascades (rolled back)', async () => {
  const database = createDatabase(connectionString);
  const rollback = new Error('rollback integration fixtures');
  try {
    await database.$transaction(async (tx) => {
      const suffix = randomUUID();
      const admin = await tx.user.create({ data: { email: `admin-${suffix}@example.test`, isAdmin: true } });
      const token = randomBytes(32).toString('base64url');
      const digest = (value: string) => createHash('sha256').update(value).digest('hex');
      const now = Date.now();
      const sessionData = {
        userId: admin.id, accessTokenHash: digest(token),
        accessTokenExpiresAt: new Date(now + 600_000), expiresAt: new Date(now + 86_400_000),
      };
      const session = await tx.authSession.create({ data: sessionData });
      const app = buildApp({
        draws: createDrawRepository(tx), checkDatabase: async () => {},
        corsOrigins: ['http://localhost:5173'],
        userManagement: { users: createUserRepository(tx), sessions: createSessionRepository(tx), accessCookieName: 'access_token' },
      });
      const headers = { cookie: `access_token=${token}`, origin: 'http://localhost:5173' };
      try {
        const email = `USER-${suffix}@EXAMPLE.TEST`;
        const created = await app.inject({ method: 'POST', url: '/users', headers, payload: { email, name: ' Alice ' } });
        assert.equal(created.statusCode, 201);
        const id = created.json().id as string;
        assert.equal(created.json().email, email.toLowerCase());
        assert.equal(created.json().name, 'Alice');
        assert.equal(created.json().isAdmin, false);
        assert.deepEqual(Object.keys(created.json()).sort(), ['createdAt', 'email', 'id', 'isAdmin', 'name', 'updatedAt']);

        // Verify database uniqueness even for legacy mixed-case email values.
        await tx.user.update({ where: { id }, data: { email } });
        await tx.$executeRawUnsafe('SAVEPOINT duplicate_email');
        const duplicate = await app.inject({ method: 'POST', url: '/users', headers, payload: { email: email.toLowerCase() } });
        assert.equal(duplicate.statusCode, 409);
        await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT duplicate_email');
        await tx.$executeRawUnsafe('RELEASE SAVEPOINT duplicate_email');

        const page = await app.inject({ url: '/users?limit=1&offset=0', headers });
        assert.equal(page.statusCode, 200);
        assert.equal(page.json().items.length, 1);
        assert.equal((await app.inject({ url: `/users/${id}`, headers })).json().id, id);
        const updated = await app.inject({ method: 'PATCH', url: `/users/${id}`, headers, payload: { email, name: null } });
        assert.equal(updated.statusCode, 200);
        assert.equal(updated.json().name, null);
        assert.equal(updated.json().email, email.toLowerCase());
        const escalated = await app.inject({ method: 'PATCH', url: `/users/${id}`, headers, payload: { isAdmin: true } });
        assert.equal(escalated.statusCode, 400);
        assert.equal((await tx.user.findUniqueOrThrow({ where: { id } })).isAdmin, false);

        // Privilege changes and session revocation take effect on the next request.
        await tx.user.update({ where: { id: admin.id }, data: { isAdmin: false } });
        assert.equal((await app.inject({ url: '/users', headers })).statusCode, 403);
        await tx.user.update({ where: { id: admin.id }, data: { isAdmin: true } });
        await tx.authSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
        assert.equal((await app.inject({ url: '/users', headers })).statusCode, 401);
        await tx.authSession.update({ where: { id: session.id }, data: { revokedAt: null } });
        const expiredToken = randomBytes(32).toString('base64url');
        await tx.authSession.create({ data: {
          ...sessionData, accessTokenHash: digest(expiredToken),
          createdAt: new Date(now - 3_600_000), accessTokenExpiresAt: new Date(now - 60_000),
        } });
        assert.equal((await app.inject({ url: '/users', headers: { cookie: `access_token=${expiredToken}` } })).statusCode, 401);

        const ownedSession = await tx.authSession.create({ data: { ...sessionData, userId: id, accessTokenHash: digest(randomBytes(32).toString('base64url')) } });
        await tx.refreshToken.create({ data: { sessionId: ownedSession.id, tokenHash: digest(randomBytes(32).toString('base64url')), expiresAt: sessionData.expiresAt } });
        const grid = await tx.savedGrid.create({ data: { userId: id, numbers: [1, 2, 3, 4, 5], stars: [1, 2] } });
        await tx.gridPlay.create({ data: { userId: id, gridId: grid.id, drawDate: new Date('2099-01-01'), numbers: grid.numbers, stars: grid.stars } });
        assert.equal((await app.inject({ method: 'DELETE', url: `/users/${id}`, headers })).statusCode, 204);
        assert.equal(await tx.authSession.count({ where: { userId: id } }), 0);
        assert.equal(await tx.refreshToken.count({ where: { sessionId: ownedSession.id } }), 0);
        assert.equal(await tx.savedGrid.count({ where: { userId: id } }), 0);
        assert.equal(await tx.gridPlay.count({ where: { userId: id } }), 0);
        assert.equal((await app.inject({ url: `/users/${id}`, headers })).statusCode, 404);
        assert.equal((await app.inject({ method: 'PATCH', url: `/users/${id}`, headers, payload: { name: 'Missing' } })).statusCode, 404);
        assert.equal((await app.inject({ method: 'DELETE', url: `/users/${id}`, headers })).statusCode, 404);
      } finally {
        await app.close();
      }
      throw rollback;
    }, { timeout: 30_000 });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await database.$disconnect();
  }
});
