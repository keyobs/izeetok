import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readConfig } from '../src/config.js';
import { fetchResult, RetryableError } from '../src/fetchResult.js';

const html = readFileSync(new URL('./fixtures/fdj-2026-12-01.html', import.meta.url), 'utf8');
const config = readConfig({});
const signal = new AbortController().signal;
const response = (body: string, status = 200, headers = {}) => new Response(body, { status, headers: { 'content-type': 'text/html', ...headers } });

test('fetches the dated page without cookies or automatic redirects', async () => {
  const draw = await fetchResult(config, '2026-12-01', signal, async (url, init) => {
    assert.equal(String(url), 'https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/resultats/mardi-01-decembre-2026');
    assert.equal(init?.redirect, 'manual');
    return response(html);
  });
  assert.equal(draw?.id, '26096');
});

test('404 is pending, 429 respects Retry-After, failures have bounded retry semantics', async () => {
  assert.equal(await fetchResult(config, '2026-12-01', signal, async () => response('', 404)), null);
  await assert.rejects(fetchResult(config, '2026-12-01', signal, async () => response('', 429, { 'retry-after': '90' })),
    (error: unknown) => error instanceof RetryableError && error.retryAfterMs === 90_000);
  await assert.rejects(fetchResult(config, '2026-12-01', signal, async () => response('', 503)), RetryableError);
  await assert.rejects(fetchResult(config, '2026-12-01', signal, async () => { throw new Error('network'); }), RetryableError);
  await assert.rejects(fetchResult(config, '2026-12-01', signal, async () => response('', 403)), /403/);
});

test('rejects redirects outside FDJ before making another request', async () => {
  let calls = 0;
  await assert.rejects(fetchResult(config, '2026-12-01', signal, async () => {
    calls++;
    return response('', 302, { location: 'https://other.example/result' });
  }), /allowed origin/);
  assert.equal(calls, 1);
});

test('limits actual streamed bytes even without Content-Length and refuses non-HTML', async () => {
  const small = { ...config, maxBytes: 4 };
  await assert.rejects(fetchResult(small, '2026-12-01', signal, async () => response('12345')), /size limit/);
  await assert.rejects(fetchResult(config, '2026-12-01', signal, async () => new Response('{}', { headers: { 'content-type': 'application/json' } })), /not HTML/);
});

test('aborting cancels the request instead of turning shutdown into a retry', async () => {
  const abort = new AbortController();
  const promise = fetchResult(config, '2026-12-01', abort.signal, async (_, init) => new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  }));
  abort.abort();
  await assert.rejects(promise, (error: unknown) => error === abort.signal.reason);
});
