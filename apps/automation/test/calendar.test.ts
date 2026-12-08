import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateSlug, localTime, validateDate } from '../src/calendar.js';
import { readConfig } from '../src/config.js';

test('French URL dates cover every month, weekdays and year rollover', () => {
  const months = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  months.forEach((month, index) => assert.match(dateSlug(`2026-${String(index + 1).padStart(2, '0')}-01`), new RegExp(`-01-${month}-2026$`)));
  assert.equal(dateSlug('2026-12-01'), 'mardi-01-decembre-2026');
  assert.equal(dateSlug('2027-01-01'), 'vendredi-01-janvier-2027');
  assert.throws(() => validateDate('2026-02-29'));
  assert.throws(() => validateDate('2026-1-01'));
});

test('Paris publication hours follow summer/winter offsets and local date', () => {
  assert.deepEqual(localTime(new Date('2026-12-01T20:10:00Z'), 'Europe/Paris'), { date: '2026-12-01', time: '21:10', day: 'tuesday' });
  assert.equal(localTime(new Date('2026-07-07T19:10:00Z'), 'Europe/Paris').time, '21:10');
  assert.equal(localTime(new Date('2026-12-31T23:30:00Z'), 'Europe/Paris').date, '2027-01-01');
});

test('configuration rejects invalid scheduling, unbounded resources and non-FDJ sources', () => {
  for (const env of [
    { CRAWLER_WINDOW_START: '22:00' }, { CRAWLER_WINDOW_END: '25:00' },
    { CRAWLER_TIMEZONE: 'Europe/Unknown' }, { CRAWLER_DRAW_DAYS: 'tuesday,' },
    { CRAWLER_POLL_INTERVAL_MS: '0' }, { CRAWLER_HTTP_MAX_ATTEMPTS: 'Infinity' },
    { FDJ_RESULTS_URL_TEMPLATE: 'https://example.com/{date}' },
    { FDJ_RESULTS_URL_TEMPLATE: 'https://user:password@www.fdj.fr/{date}' },
    { CRAWLER_USER_AGENT: 'bad\r\nheader' },
  ]) assert.throws(() => readConfig(env));
  assert.equal(readConfig({}).intervalMs, 30_000);
});
