import { load } from 'cheerio';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { dateSlug, localTime, validateDate } from './calendar.js';

export interface CollectedDraw extends Grid {
  id: string;
  date: string;
  source: 'fdj-html';
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const values = (value: unknown): number[] => {
  if (!Array.isArray(value) || !value.every((n: unknown) => typeof n === 'string' && /^\d{1,2}$/.test(n))) {
    throw new Error('Invalid FDJ result values');
  }
  return value.map(Number);
};

export const parseFdjResult = (html: string, date: string): CollectedDraw | null => {
  validateDate(date);
  const $ = load(html);
  const heading = dateSlug(date).replace(/-(\d{2})-/, (_, day: string) => `-${Number(day)}-`).replaceAll('-', ' ');
  if (!$('h1,h2').toArray().some((el) => normalize($(el).text()) === `tirage du ${heading}`)) {
    throw new Error('FDJ page does not identify the requested draw date');
  }
  const grid = $('#result-grid-1');
  if (grid.length > 1) throw new Error('Ambiguous FDJ result block');
  const numbers = grid.find('[id^="ball-primary-ball"]').toArray().map((el) => Number($(el).text().trim()));
  const stars = grid.find('[id^="ball-secondary-ball"]').toArray().map((el) => Number($(el).text().trim()));
  if (numbers.length < 5 || stars.length < 2) return null;
  const visible = parseGrid({ numbers, stars });

  // Decode JSON data carried by React Flight without executing page scripts.
  const chunks: string[] = [];
  $('script').each((_, el) => {
    const text = $(el).text().trim();
    const match = /^self\.__next_f\.push\(([\s\S]*)\);?$/.exec(text);
    if (!match) return;
    let payload: unknown;
    try { payload = JSON.parse(match[1]); } catch { return; }
    if (Array.isArray(payload) && payload[0] === 1 && typeof payload[1] === 'string') chunks.push(payload[1]);
  });
  const candidates: CollectedDraw[] = [];
  const visit = (value: unknown, depth: number) => {
    if (depth > 100) throw new Error('FDJ data nesting limit exceeded');
    if (record(value)) {
      if (value.gameName === 'euromillions' && 'numbers' in value && typeof value.date === 'string') {
        const instant = new Date(value.date);
        if (!Number.isFinite(instant.getTime()) || !/^\d{4}-\d{2}-\d{2}T/.test(value.date)) throw new Error('Invalid FDJ result date');
        if (localTime(instant, 'Europe/Paris').date === date) {
          if (typeof value.externalId !== 'string' || !/^\d{5}$/.test(value.externalId)) throw new Error('Missing official FDJ identifier');
          const parsed = parseGrid({ numbers: values(value.numbers), stars: values(value.complementariesNumbers) });
          candidates.push({ id: value.externalId, date, ...parsed, source: 'fdj-html' });
        }
      }
      for (const child of Object.values(value)) visit(child, depth + 1);
    } else if (Array.isArray(value)) {
      for (const child of value) visit(child, depth + 1);
    }
  };
  for (const line of chunks.join('').split('\n')) {
    const match = /^[\da-f]+:([[{][\s\S]*)$/.exec(line);
    if (!match) continue;
    let data: unknown;
    try { data = JSON.parse(match[1]); } catch { continue; }
    visit(data, 0);
  }
  if (!candidates.length) throw new Error('Complete visible result lacks matching official FDJ data');
  const candidate = candidates[0];
  if (candidates.some((c) => JSON.stringify(c) !== JSON.stringify(candidate))
      || candidate.numbers.join() !== visible.numbers.join() || candidate.stars.join() !== visible.stars.join()) {
    throw new Error('Conflicting FDJ results');
  }
  return candidate;
};
