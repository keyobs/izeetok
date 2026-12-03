import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { buildApp } from '../src/buildApp.js';
import type { DrawDto, DrawQuery, DrawRepository } from '../src/draws/drawRepository.js';

const draw: DrawDto = {
  id: '2026001', date: '2026-01-02', numbers: [1, 2, 3, 4, 5], stars: [1, 2], jackpot: '17000000', source: 'fdj-csv',
};

const setup = (t: TestContext, overrides: Partial<DrawRepository> = {}, checkDatabase = async () => {}) => {
  const queries: DrawQuery[] = [];
  const app = buildApp({
    draws: {
      list: async (query) => { queries.push(query); return [draw]; },
      latest: async () => draw,
      byId: async (id) => id === draw.id ? draw : null,
      ...overrides,
    },
    checkDatabase,
    corsOrigins: ['http://localhost:5173'],
  });
  t.after(() => app.close());
  return { app, queries };
};

test('draw list validates and forwards pagination and inclusive date filters', async (t) => {
  const { app, queries } = setup(t);
  const response = await app.inject('/draws?limit=10&offset=20&from=2026-01-01&to=2026-01-31');
  assert.equal(response.statusCode, 200);
  assert.deepEqual(queries.map((query) => ({ ...query })), [{ limit: 10, offset: 20, from: '2026-01-01', to: '2026-01-31' }]);
  assert.deepEqual(response.json(), { items: [draw], limit: 10, offset: 20 });
});

test('draw list has bounded defaults and supports empty history', async (t) => {
  const { app, queries } = setup(t, { list: async (query) => { queries.push(query); return []; } });
  const response = await app.inject('/draws');
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { items: [], limit: 50, offset: 0 });
});

test('invalid pagination, dates and extra query fields are rejected before data access', async (t) => {
  const { app, queries } = setup(t);
  for (const query of [
    'limit=0', 'limit=101', 'limit=1.5', 'offset=-1', 'offset=1000001',
    'from=2026-02-30', 'from=not-a-date', 'from=2026-02-01&to=2026-01-01', 'unexpected=value',
  ]) {
    const response = await app.inject(`/draws?${query}`);
    assert.equal(response.statusCode, 400, query);
  }
  assert.equal(queries.length, 0);
});

test('latest and by-id routes return a draw or an explicit 404', async (t) => {
  const { app } = setup(t);
  assert.deepEqual((await app.inject('/draws/latest')).json(), draw);
  assert.deepEqual((await app.inject(`/draws/${draw.id}`)).json(), draw);
  assert.equal((await app.inject('/draws/missing')).statusCode, 404);
  const { app: emptyApp } = setup(t, { latest: async () => null });
  assert.equal((await emptyApp.inject('/draws/latest')).statusCode, 404);
});

test('database failures do not expose internal errors in HTTP responses', async (t) => {
  const { app } = setup(t, { list: async () => { throw new Error('private database detail'); } });
  const response = await app.inject('/draws');
  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.json(), { error: 'Internal server error' });
});

test('liveness is independent of database readiness', async (t) => {
  const { app } = setup(t, {}, async () => { throw new Error('private connection detail'); });
  assert.equal((await app.inject('/health')).statusCode, 200);
  const response = await app.inject('/health/ready');
  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.json(), { status: 'unavailable' });
  const { app: readyApp } = setup(t);
  assert.equal((await readyApp.inject('/health/ready')).statusCode, 200);
});

test('CORS grants credentialed access only to configured origins', async (t) => {
  const { app } = setup(t);
  const allowed = await app.inject({ url: '/health', headers: { origin: 'http://localhost:5173' } });
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(allowed.headers['access-control-allow-credentials'], 'true');
  const denied = await app.inject({ url: '/health', headers: { origin: 'https://untrusted.example' } });
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
});

test('deployment metadata is public and independent of database readiness', async (t) => {
  const manifest = { protocolVersion: 1, app: {
    name: 'izeetok-api', version: '0.2.0', env: 'production', commit: null, deployedAt: null,
  } };
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null },
    checkDatabase: async () => { throw new Error('database unavailable'); },
    corsOrigins: [],
    deploymentManifest: JSON.stringify(manifest),
  });
  t.after(() => app.close());
  const response = await app.inject('/pulsepit-deployment.json');
  assert.equal(response.statusCode, 200);
  assert.match(response.headers['content-type'] ?? '', /application\/json/);
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.deepEqual(response.json(), manifest);
  assert.equal((await app.inject('/health/ready')).statusCode, 503);
});

test('closing the app releases its database connection', async () => {
  let closed = false;
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null },
    checkDatabase: async () => {},
    closeDatabase: async () => { closed = true; },
    corsOrigins: [],
  });
  await app.ready();
  await app.close();
  assert.equal(closed, true);
});
