import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { classifyGridFamily } from './classifyGridFamily.ts';
import { discoverStructure } from './discoverStructure.ts';

const draws = parseFdjCsv(readFileSync(resolve(process.cwd(), 'public/results/euromillions_202002.csv'), 'utf8')).slice(0, 80);
const discovery = discoverStructure(draws, {
  kCandidates: [2, 3], neighborCount: 5, bootstrapIterations: 2, seed: 42,
});

describe('classifyGridFamily', () => {
  it('assigns historical grids to their discovered clusters using the frozen projection', () => {
    for (const [index, draw] of draws.entries()) {
      expect(String(classifyGridFamily(draw, discovery)?.clusterId)).toBe(discovery.embeddings[index].clusterId);
    }
  });

  it('is invariant to grid order and leaves the reference model unchanged', () => {
    const snapshot = structuredClone(discovery);
    const draw = draws[0];
    const reordered: Grid = { numbers: [...draw.numbers], stars: [...draw.stars] };
    reordered.numbers.reverse();
    reordered.stars.reverse();

    expect(classifyGridFamily(reordered, discovery)).toEqual(classifyGridFamily(draw, discovery));
    expect(discovery).toEqual(snapshot);
  });

  it('returns no family when the reference has no clusters', () => {
    expect(classifyGridFamily(draws[0], { ...discovery, embeddings: [], families: [] })).toBeNull();
  });
});
