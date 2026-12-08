import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WorkerEvent } from '../src/worker.js';
import type { CollectedDraw } from '../src/parseFdjResult.js';
import { readConfig } from '../src/config.js';
import { RetryableError } from '../src/fetchResult.js';
import { runWorker } from '../src/worker.js';

const config = readConfig({});
const draw: CollectedDraw = { id: '26096', date: '2026-12-01', numbers: [10, 14, 15, 17, 23], stars: [8, 12], source: 'fdj-html' };

test('waits for the Paris window then polls until complete, with no overlapping requests', async () => {
  const abort = new AbortController();
  let now = new Date('2026-12-01T20:09:30Z');
  let requests = 0;
  const events: WorkerEvent[] = [];
  await runWorker(config, abort.signal, {
    now: () => now,
    sleep: async (ms) => { now = new Date(now.getTime() + ms); },
    collect: async (_, date) => { assert.equal(date, draw.date); return ++requests === 1 ? null : draw; },
    report: (event) => { events.push(event); if (event.status === 'collected') abort.abort(); },
  });
  assert.deepEqual(events.map((e) => e.status), ['waiting', 'collected']);
  assert.equal(requests, 2);
});

test('stops collecting at the deadline instead of polling outside the window', async () => {
  const abort = new AbortController();
  let now = new Date('2026-12-01T20:59:50Z');
  const events: WorkerEvent[] = [];
  await runWorker(config, abort.signal, {
    now: () => now,
    sleep: async (ms) => { now = new Date(now.getTime() + ms); },
    collect: async () => null,
    report: (event) => { events.push(event); if (event.status === 'expired') abort.abort(); },
  });
  assert.deepEqual(events.map((e) => e.status), ['waiting', 'expired']);
  assert.equal(events.at(-1)?.attempts, 1);
});

test('backs off after rate limiting and bounds consecutive failures', async () => {
  const abort = new AbortController();
  let now = new Date('2026-12-01T20:15:00Z');
  const pauses: number[] = [];
  let attempts = 0;
  await runWorker(config, abort.signal, {
    now: () => now,
    sleep: async (ms) => { pauses.push(ms); now = new Date(now.getTime() + ms); },
    collect: async () => { attempts++; throw new RetryableError('FDJ HTTP 429', 90_000); },
    report: (event) => { if (event.status === 'failed') abort.abort(); },
  });
  assert.equal(attempts, 3);
  assert.deepEqual(pauses.slice(0, 2), [90_000, 90_000]);
});

test('does not fetch on an unscheduled day', async () => {
  const abort = new AbortController();
  await runWorker(config, abort.signal, {
    now: () => new Date('2026-12-02T20:15:00Z'),
    collect: async () => { assert.fail('Unexpected FDJ request'); },
    sleep: async () => { abort.abort(); },
  });
});

test('keeps a completed session idle instead of collecting it twice', async () => {
  const abort = new AbortController();
  let attempts = 0;
  let sleeps = 0;
  await runWorker(config, abort.signal, {
    now: () => new Date('2026-12-01T20:15:00Z'),
    collect: async () => { attempts++; return draw; },
    report: () => undefined,
    sleep: async () => { if (++sleeps === 3) abort.abort(); },
  });
  assert.equal(attempts, 1);
});
