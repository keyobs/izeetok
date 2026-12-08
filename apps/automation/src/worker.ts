import { setTimeout as delay } from 'node:timers/promises';
import type { CrawlerConfig } from './config.js';
import type { CollectedDraw } from './parseFdjResult.js';
import { dateSlug, localTime } from './calendar.js';
import { fetchResult, RetryableError } from './fetchResult.js';

export interface WorkerEvent {
  status: 'waiting' | 'collected' | 'expired' | 'failed';
  date: string;
  attempts: number;
  draw?: CollectedDraw;
  error?: string;
}

interface WorkerDependencies {
  now: () => Date;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  collect: (config: CrawlerConfig, date: string, signal: AbortSignal) => Promise<CollectedDraw | null>;
  report: (event: WorkerEvent) => void;
}

const millisecondsLeft = (now: Date, config: CrawlerConfig): number => {
  const time = localTime(now, config.timezone).time;
  const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
  return (minutes(config.end) - minutes(time)) * 60_000 - now.getUTCSeconds() * 1_000 - now.getUTCMilliseconds();
};

export const runWorker = async (
  config: CrawlerConfig, signal: AbortSignal,
  overrides: Partial<WorkerDependencies> = {},
): Promise<void> => {
  const deps: WorkerDependencies = {
    now: () => new Date(),
    sleep: async (ms, abort) => { await delay(ms, undefined, { signal: abort }); },
    collect: fetchResult,
    report: (event) => { console.log(JSON.stringify({
      ...event, observedAt: new Date().toISOString(),
      sourceUrl: config.urlTemplate.replace('{date}', dateSlug(event.date)),
    })); },
    ...overrides,
  };
  // Session memory prevents duplicate collection in this process only. DB import remains a separate step.
  const completed = new Set<string>();
  while (!signal.aborted) {
    const now = deps.now();
    const local = localTime(now, config.timezone);
    if (!completed.has(local.date) && config.days.includes(local.day) && local.time >= config.start && local.time < config.end) {
      let attempts = 0;
      let failures = 0;
      const sessionSignal = AbortSignal.any([signal, AbortSignal.timeout(millisecondsLeft(now, config))]);
      for (;;) {
        if (signal.aborted) return;
        if (sessionSignal.aborted || millisecondsLeft(deps.now(), config) <= 0 || localTime(deps.now(), config.timezone).date !== local.date) {
          deps.report({ status: 'expired', date: local.date, attempts });
          break;
        }
        attempts++;
        let pause = config.intervalMs;
        try {
          const draw = await deps.collect(config, local.date, sessionSignal);
          failures = 0;
          if (draw) {
            deps.report({ status: 'collected', date: local.date, attempts, draw });
            break;
          }
          deps.report({ status: 'waiting', date: local.date, attempts });
        } catch (error: unknown) {
          if (signal.aborted) return;
          if (sessionSignal.aborted) {
            deps.report({ status: 'expired', date: local.date, attempts });
            break;
          }
          if (!(error instanceof RetryableError) || ++failures >= config.maxAttempts) {
            deps.report({ status: 'failed', date: local.date, attempts, error: error instanceof Error ? error.message : 'Collection failed' });
            break;
          }
          pause = Math.max(config.intervalMs * 2 ** (failures - 1), error.retryAfterMs);
        }
        try { await deps.sleep(Math.min(pause, Math.max(0, millisecondsLeft(deps.now(), config))), sessionSignal); }
        catch { if (signal.aborted) return; }
      }
      completed.add(local.date);
      // Bound memory even if the worker runs for years.
      for (const date of completed) if (date !== local.date) completed.delete(date);
    }
    try { await deps.sleep(config.intervalMs, signal); }
    catch (error: unknown) { if (!signal.aborted) throw error; }
  }
};
