import { describe, expect, it } from 'vitest';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { situateGrid } from './situateGrid.ts';

const draw = (date: string, numbers: Draw['numbers'], stars: Draw['stars']): Draw =>
  ({ id: date, date, numbers, stars, source: 'manual' });

const DRAWS = [
  draw('2026-01-02', [1, 2, 3, 4, 5], [1, 9]),
  draw('2026-03-06', [2, 10, 20, 30, 40], [2, 3]),
  draw('2026-02-03', [2, 11, 21, 31, 41], [1, 4]),
  draw('2026-01-09', [6, 7, 8, 12, 13], [5, 6]),
];

describe('situateGrid', () => {
  it('counts draws, share and latest date for each number and star', () => {
    const situation = situateGrid({ numbers: [1, 2, 9, 40, 50], stars: [1, 2] }, DRAWS);

    expect(situation).toEqual([
      { kind: 'number', value: 1, drawCount: 1, share: 0.25, lastDate: '2026-01-02' },
      { kind: 'number', value: 2, drawCount: 3, share: 0.75, lastDate: '2026-03-06' },
      // 9 only came out as a star, which must not count for the number.
      { kind: 'number', value: 9, drawCount: 0, share: 0, lastDate: null },
      { kind: 'number', value: 40, drawCount: 1, share: 0.25, lastDate: '2026-03-06' },
      { kind: 'number', value: 50, drawCount: 0, share: 0, lastDate: null },
      { kind: 'star', value: 1, drawCount: 2, share: 0.5, lastDate: '2026-02-03' },
      { kind: 'star', value: 2, drawCount: 1, share: 0.25, lastDate: '2026-03-06' },
    ]);
  });
});
