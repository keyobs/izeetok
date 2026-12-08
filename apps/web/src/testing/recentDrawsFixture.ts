import type { Draw } from '@izeetok/analysis/draw/Draw';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { REAL_CSV_TEXT } from './testCsvFixture.ts';

export const RECENT_DRAW_COUNT = 150;

// The most recent real draws, enough to exercise the laboratory flow (walk-forward
// backtest, baselines, Monte Carlo) without paying for the full history.
export const RECENT_DRAWS: Draw[] = parseFdjCsv(REAL_CSV_TEXT)
  .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
  .slice(0, RECENT_DRAW_COUNT);
