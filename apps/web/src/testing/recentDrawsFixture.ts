import type { Draw } from '@izeetok/analysis/draw/Draw';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { REAL_CSV_TEXT } from './testCsvFixture.ts';

const sorted = parseFdjCsv(REAL_CSV_TEXT).sort(
  (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
);
const latest = new Date(`${sorted[0].date}T00:00:00Z`);
const oneYearBefore = new Date(Date.UTC(latest.getUTCFullYear() - 1, latest.getUTCMonth(), latest.getUTCDate()))
  .toISOString()
  .slice(0, 10);

// The real draws of the last year, most recent first: enough to exercise every
// flow (walk-forward backtest, baselines, Monte Carlo) without paying for the
// full history.
export const RECENT_DRAWS: Draw[] = sorted.filter((draw) => draw.date > oneYearBefore);
