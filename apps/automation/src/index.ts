import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { dateSlug, localTime, validateDate } from './calendar.js';
import { readConfig } from './config.js';
import { fetchResult, RetryableError } from './fetchResult.js';
import { parseFdjResult } from './parseFdjResult.js';
import { runWorker } from './worker.js';

const abort = new AbortController();
const stop = () => abort.abort();
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  const args = process.argv.slice(2);
  let once = false;
  let date: string | undefined;
  let html: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--once') once = true;
    else if (['--date', '--html'].includes(args[i])) {
      const option = args[i];
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new Error(`Missing value for ${option}`);
      if (option === '--date') date = validateDate(value);
      else html = value;
    } else throw new Error('Usage: collect [--once [--date YYYY-MM-DD]] [--html path --date YYYY-MM-DD]');
  }
  if ((date && !once && !html) || (html && !date)) throw new Error('--date requires --once; --html requires an explicit --date');
  const config = readConfig(process.env);
  if (once || html) {
    const target = date ?? localTime(new Date(), config.timezone).date;
    let draw = null;
    if (html) {
      const file = await readFile(html);
      if (file.byteLength > config.maxBytes) throw new Error('HTML fixture exceeds the size limit');
      draw = parseFdjResult(file.toString('utf8'), target);
    } else {
      for (let attempt = 1; ; attempt++) {
        try { draw = await fetchResult(config, target, abort.signal); break; }
        catch (error: unknown) {
          if (!(error instanceof RetryableError) || attempt >= config.maxAttempts) throw error;
          await delay(Math.max(config.intervalMs * 2 ** (attempt - 1), error.retryAfterMs), undefined, { signal: abort.signal });
        }
      }
    }
    console.log(JSON.stringify({
      status: draw ? 'collected' : 'waiting', date: target, draw,
      observedAt: new Date().toISOString(),
      sourceUrl: config.urlTemplate.replace('{date}', dateSlug(target)),
    }));
    if (!draw) process.exitCode = 2;
  } else {
    console.log(JSON.stringify({ status: 'started', mode: 'collection-only', timezone: config.timezone }));
    await runWorker(config, abort.signal);
  }
} catch (error: unknown) {
  if (!abort.signal.aborted) {
    console.error(JSON.stringify({ status: 'failed', error: error instanceof Error ? error.message : 'Worker failed' }));
    process.exitCode = 1;
  }
} finally {
  process.removeListener('SIGINT', stop);
  process.removeListener('SIGTERM', stop);
}
