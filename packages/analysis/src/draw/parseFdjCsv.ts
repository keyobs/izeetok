import type { Draw } from './Draw.ts';
import { parseGrid } from '../grid/Grid.ts';

const DASH_NUMBER = /-(\d+)/g;

const parseDashList = (value: string): number[] =>
  [...value.matchAll(DASH_NUMBER)].map((match) => Number(match[1]));

const parseFdjDate = (value: string): string => {
  const [day, month, year] = value.split('/');
  return `${year}-${month}-${day}`;
};

const columnIndex = (columns: string[], name: string): number => {
  const index = columns.indexOf(name);
  if (index === -1) throw new Error(`Missing FDJ CSV column: ${name}`);
  return index;
};

export const parseFdjCsv = (csvText: string): Draw[] => {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const [headerLine, ...rows] = lines;
  if (!headerLine) throw new Error('FDJ CSV header is required');
  const columns = headerLine.split(';');

  const idIndex = columnIndex(columns, 'annee_numero_de_tirage');
  const dateIndex = columnIndex(columns, 'date_de_tirage');
  const numbersIndex = columnIndex(columns, 'boules_gagnantes_en_ordre_croissant');
  const starsIndex = columnIndex(columns, 'etoiles_gagnantes_en_ordre_croissant');

  const ids = new Set<string>();
  const dates = new Set<string>();
  return rows.map((row) => {
    const cells = row.split(';');
    const id = cells[idIndex]?.trim();
    const rawDate = cells[dateIndex]?.trim();
    if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || !rawDate || !/^\d{2}\/\d{2}\/\d{4}$/.test(rawDate)) {
      throw new Error('Invalid FDJ draw identifier or date');
    }
    const date = parseFdjDate(rawDate);
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw new Error('Invalid FDJ date');
    if (ids.has(id) || dates.has(date)) throw new Error('Duplicate FDJ draw identifier or date');
    ids.add(id);
    dates.add(date);
    if (![cells[numbersIndex], cells[starsIndex]].every((value) => typeof value === 'string' && /^-\d+(?:-\d+)*-$/.test(value.trim()))) {
      throw new Error('Invalid FDJ grid values');
    }
    const grid = parseGrid({
      numbers: parseDashList(cells[numbersIndex]),
      stars: parseDashList(cells[starsIndex]),
    });

    return {
      id,
      date,
      numbers: grid.numbers,
      stars: grid.stars,
      source: 'fdj-csv',
    } satisfies Draw;
  });
};
