import type { Database } from '@izeetok/database';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { EVALUATION_VERSION, FEATURE_VERSION, evaluateGridResult } from '@izeetok/analysis/grid/GridEvaluation';
import { prepareHistory } from '@izeetok/analysis/draw/prepareHistory';
import { descriptorSchema, evaluationSchema, historySchema, jsonObjectSchema } from '@izeetok/analysis/contracts';
import { ensureCatalogueGrid } from './catalogue.js';

export class HistoryUnavailableError extends Error {}
export class HistoryChangedError extends Error {}

export const createAnalysisService = (database: Database) => {
  let prepared: { revision: string; history: ReturnType<typeof prepareHistory> } | null = null;
  const history = async () => {
    const current = await database.officialHistorySnapshot.findFirst({ where: { isCurrent: true } });
    if (!current) throw new HistoryUnavailableError('Import official history first');
    return historySchema.parse({ revision: current.revision, draws: current.draws });
  };
  return {
    history,
    async evaluate(input: Grid, historyRevision: string) {
      const snapshot = await history();
      if (snapshot.revision !== historyRevision) throw new HistoryChangedError('Official history changed');
      if (snapshot.draws.length === 0) throw new HistoryUnavailableError('Official history is empty');
      const grid = parseGrid(input);
      const key = gridKey(grid)!;
      const identity = { gridKey: key, historyRevision, algorithmVersion: EVALUATION_VERSION };
      const result = await database.$transaction(async (tx) => {
        // Deduplicate even when different API instances evaluate the same grid concurrently.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`${historyRevision}:${key}:${EVALUATION_VERSION}`}))::text`;
        const cached = await tx.gridEvaluation.findUnique({ where: { gridKey_historyRevision_algorithmVersion: identity } });
        if (cached) return evaluationSchema.parse(cached.result);
        const descriptor = await ensureCatalogueGrid(tx, grid);
        if (prepared?.revision !== historyRevision) {
          const cachedDescriptors = await tx.grid.findMany({
            where: { key: { in: snapshot.draws.map((draw) => gridKey(draw)!) }, featureVersion: FEATURE_VERSION },
            select: { key: true, descriptor: true },
          });
          const descriptors = new Map(cachedDescriptors.map((row) => [row.key, descriptorSchema.parse(row.descriptor)]));
          prepared = { revision: historyRevision, history: prepareHistory(snapshot.draws, descriptors) };
        }
        const evaluation = evaluateGridResult(grid, prepared.history, descriptor);
        await tx.gridEvaluation.create({ data: { ...identity, result: jsonObjectSchema.parse(evaluation) } });
        return evaluation;
      }, { timeout: 30_000 });
      return { ...identity, result };
    },
  };
};

export type AnalysisService = ReturnType<typeof createAnalysisService>;
