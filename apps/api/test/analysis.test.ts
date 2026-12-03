import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { prepareHistory } from '@izeetok/analysis/draw/prepareHistory';
import { evaluateGridResult, EVALUATION_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { buildApp } from '../src/buildApp.js';
import { HistoryChangedError, HistoryUnavailableError } from '../src/analysis/analysisService.js';

const revision = 'a'.repeat(64);
const draw: Draw = { id: 'official', date: '2026-11-27', numbers: [3, 7, 19, 31, 42], stars: [2, 9], source: 'fdj-csv' };
const origin = 'http://localhost:5173';

test('public analysis validates grids, revision and Origin before storage', async (t) => {
  let calls = 0;
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null }, checkDatabase: async () => {}, corsOrigins: [origin],
    analysis: {
      history: async () => ({ revision, draws: [draw] }),
      evaluate: async (grid, historyRevision) => {
        calls += 1;
        if (historyRevision !== revision) throw new HistoryChangedError();
        return { gridKey: gridKey(grid)!, historyRevision, algorithmVersion: EVALUATION_VERSION, result: evaluateGridResult(grid, prepareHistory([draw])) };
      },
    },
  });
  t.after(() => app.close());
  const history = await app.inject('/analysis/history');
  assert.equal(history.statusCode, 200);
  assert.equal(history.headers['cache-control'], 'no-store');
  const payload = { numbers: draw.numbers, stars: draw.stars, historyRevision: revision };
  for (const invalid of [
    { ...payload, numbers: [1, 1, 3, 4, 5] }, { ...payload, stars: [1, 13] },
    { ...payload, userId: 'other-user' }, { ...payload, historyRevision: 'invalid' },
  ]) {
    assert.equal((await app.inject({ method: 'POST', url: '/analysis/evaluations', headers: { origin }, payload: invalid })).statusCode, 400);
  }
  assert.equal((await app.inject({ method: 'POST', url: '/analysis/evaluations', payload })).statusCode, 403);
  assert.equal(calls, 0);
  const evaluated = await app.inject({ method: 'POST', url: '/analysis/evaluations', headers: { origin }, payload });
  assert.equal(evaluated.statusCode, 200);
  assert.equal(evaluated.json().result.exactMatch.id, 'official');
  assert.equal(evaluated.json().historyRevision, revision);
  assert.equal((await app.inject({ method: 'POST', url: '/analysis/evaluations', headers: { origin }, payload: { ...payload, historyRevision: 'b'.repeat(64) } })).statusCode, 409);
});

test('missing official history returns an actionable 503 rather than using user grids', async (t) => {
  const app = buildApp({
    draws: { list: async () => [], latest: async () => null, byId: async () => null }, checkDatabase: async () => {}, corsOrigins: [origin],
    analysis: { history: async () => { throw new HistoryUnavailableError(); }, evaluate: async () => { throw new HistoryUnavailableError(); } },
  });
  t.after(() => app.close());
  assert.equal((await app.inject('/analysis/history')).statusCode, 503);
  assert.equal((await app.inject({ method: 'POST', url: '/analysis/evaluations', headers: { origin }, payload: { numbers: draw.numbers, stars: draw.stars, historyRevision: revision } })).statusCode, 503);
});
