import { createHash } from 'node:crypto';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { prepareHistory } from '@izeetok/analysis/draw/prepareHistory';
import { evaluateGridResult, EVALUATION_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { REAL_CSV_TEXT } from './testCsvFixture.ts';

const prepareDataset = (input: Draw[]) => {
  const draws = [...input].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const revision = createHash('sha256').update(JSON.stringify(draws)).digest('hex');
  return { draws, revision, prepared: prepareHistory(draws) };
};

// Preparing the full real history is costly: do it once per test file, and once
// per distinct input array.
let defaultDataset: ReturnType<typeof prepareDataset> | undefined;
const datasets = new WeakMap<Draw[], ReturnType<typeof prepareDataset>>();

const datasetOf = (input?: Draw[]) => {
  if (!input) return (defaultDataset ??= prepareDataset(parseFdjCsv(REAL_CSV_TEXT)));
  let dataset = datasets.get(input);
  if (!dataset) {
    dataset = prepareDataset(input);
    datasets.set(input, dataset);
  }
  return dataset;
};

export const createAnalysisFetch = (input?: Draw[]) => {
  const { draws, revision, prepared } = datasetOf(input);
  const fetcher: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/analysis/history')) return Response.json({ revision, draws });
    if (url.endsWith('/analysis/evaluations')) {
      if (typeof init?.body !== 'string') return new Response(null, { status: 400 });
      const body: unknown = JSON.parse(init.body);
      if (!body || typeof body !== 'object' || !('historyRevision' in body) || body.historyRevision !== revision) {
        return Response.json({ error: 'History changed' }, { status: 409 });
      }
      const grid = parseGrid(body);
      return Response.json({ gridKey: gridKey(grid), historyRevision: revision, algorithmVersion: EVALUATION_VERSION, result: evaluateGridResult(grid, prepared) });
    }
    return Response.json({ error: 'Authentication required' }, { status: 401 });
  };
  return Object.assign(fetcher, { dataset: { draws, revision } });
};
