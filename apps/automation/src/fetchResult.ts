import type { CrawlerConfig } from './config.js';
import type { CollectedDraw } from './parseFdjResult.js';
import { dateSlug } from './calendar.js';
import { parseFdjResult } from './parseFdjResult.js';

export class RetryableError extends Error {
  constructor(message: string, public readonly retryAfterMs = 0) { super(message); }
}

class BodyLimitError extends Error {}

const retryDelay = (value: string | null, now: number) => {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value) * 1_000;
  const instant = Date.parse(value);
  return Number.isFinite(instant) ? Math.max(0, instant - now) : 0;
};

export const fetchResult = async (
  config: CrawlerConfig, date: string, signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<CollectedDraw | null> => {
  let url = new URL(config.urlTemplate.replace('{date}', dateSlug(date)));
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(config.timeoutMs)]);
  let response: Response;
  for (let redirects = 0; ; redirects++) {
    try {
      response = await request(url, {
        signal: timeout, redirect: 'manual',
        headers: { 'User-Agent': config.userAgent, Accept: 'text/html', 'Cache-Control': 'no-cache' },
      });
    } catch {
      if (signal.aborted) throw signal.reason;
      throw new RetryableError('FDJ request failed or timed out');
    }
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    await response.body?.cancel();
    const location = response.headers.get('location');
    if (!location || redirects >= 3) throw new Error('Invalid FDJ redirect');
    url = new URL(location, url);
    if (url.origin !== 'https://www.fdj.fr' || url.username || url.password) throw new Error('FDJ redirect left the allowed origin');
  }
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404) return null;
    if (response.status === 429 || response.status >= 500) {
      throw new RetryableError(`FDJ HTTP ${response.status}`, retryDelay(response.headers.get('retry-after'), Date.now()));
    }
    throw new Error(`FDJ HTTP ${response.status}`);
  }
  if (!response.headers.get('content-type')?.toLowerCase().includes('text/html')) {
    await response.body?.cancel();
    throw new Error('FDJ response is not HTML');
  }
  if (Number(response.headers.get('content-length')) > config.maxBytes) {
    await response.body?.cancel();
    throw new BodyLimitError('FDJ response exceeds the size limit');
  }
  if (!response.body) throw new Error('Empty FDJ response');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > config.maxBytes) throw new BodyLimitError('FDJ response exceeds the size limit');
      chunks.push(value);
    }
  } catch (error: unknown) {
    await reader.cancel().catch(() => undefined);
    if (signal.aborted) throw signal.reason;
    if (timeout.aborted) throw new RetryableError('FDJ response timed out');
    if (error instanceof BodyLimitError) throw error;
    throw new RetryableError('FDJ response stream failed');
  } finally { reader.releaseLock(); }
  return parseFdjResult(Buffer.concat(chunks).toString('utf8'), date);
};
