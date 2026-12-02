import { describe, expect, it } from 'vitest';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { createDrawDataset } from './createDrawDataset.ts';

const draws: Draw[] = [
  { id: 'old', date: '2020-01-01', numbers: [1, 2, 3, 4, 5], stars: [1, 2], source: 'manual' },
  { id: 'latest', date: '2026-01-01', numbers: [6, 7, 8, 9, 10], stars: [3, 4], source: 'manual' },
];

describe('createDrawDataset', () => {
  it('identifies equal datasets consistently and detects corrections to old draws', async () => {
    const first = await createDrawDataset(draws);
    const identical = await createDrawDataset(structuredClone(draws));
    const corrected = structuredClone(draws);
    corrected[0].numbers[4] = 50;
    const changed = await createDrawDataset(corrected);
    expect(identical.revision).toBe(first.revision);
    expect(changed.revision).not.toBe(first.revision);
    expect(first.revision).toHaveLength(64);
    expect(changed.prepared.entries[0].descriptor.range).toBe(49);
  });

  it('retains row order for Discovery and prepares latest-first entries separately', async () => {
    const dataset = await createDrawDataset(draws);
    expect(dataset.prepared.entries.map(({ item }) => item.id)).toEqual(['old', 'latest']);
    expect(dataset.prepared.latestFirst.map(({ item }) => item.id)).toEqual(['latest', 'old']);
    expect(dataset.prepared.earliestDrawDate).toBe('2020-01-01');
    expect((await createDrawDataset([...draws].reverse())).revision).not.toBe(dataset.revision);
  });
});
