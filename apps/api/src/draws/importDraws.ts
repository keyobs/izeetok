import { createHash } from 'node:crypto';
import type { Database } from '@izeetok/database';
import type { Draw } from '@izeetok/analysis/draw/Draw';
import { parseFdjCsv } from '@izeetok/analysis/draw/parseFdjCsv';
import { jsonObjectSchema } from '@izeetok/analysis/contracts';
import { ensureCatalogueGrids } from '../analysis/catalogue.js';

export const importDraws = async (database: Database, csv: string) => {
  const run = await database.importRun.create({ data: { source: 'fdj-csv' } });
  try {
    const draws = parseFdjCsv(csv);
    return await database.$transaction(async (tx) => {
      // Serialize imports, including across API/CLI processes, before publishing a snapshot.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('official-draw-import'))::text`;
      const existing = new Map((await tx.draw.findMany({
        where: { id: { in: draws.map((draw) => draw.id) } },
      })).map((draw) => [draw.id, draw]));
      const additions = [];
      let updatedCount = 0;
      for (const draw of draws) {
        const previous = existing.get(draw.id);
        const data = { date: new Date(`${draw.date}T00:00:00.000Z`), numbers: draw.numbers, stars: draw.stars, source: draw.source };
        if (!previous) {
          additions.push({ id: draw.id, ...data });
        } else if (previous.date.getTime() !== data.date.getTime() || previous.source !== data.source
          || previous.numbers.join(',') !== draw.numbers.join(',') || previous.stars.join(',') !== draw.stars.join(',')) {
          await tx.draw.update({ where: { id: draw.id }, data });
          updatedCount += 1;
        }
      }
      // Initial imports use bulk inserts instead of thousands of network round trips.
      const insertedCount = additions.length ? (await tx.draw.createMany({ data: additions })).count : 0;
      await ensureCatalogueGrids(tx, draws);
      // Import additions/corrections without deleting official draws absent from this CSV.
      const rows = await tx.draw.findMany({ orderBy: [{ date: 'desc' }, { id: 'asc' }] });
      const history: Draw[] = rows.map((row) => ({
        id: row.id, date: row.date.toISOString().slice(0, 10),
        numbers: [row.numbers[0], row.numbers[1], row.numbers[2], row.numbers[3], row.numbers[4]],
        stars: [row.stars[0], row.stars[1]], source: row.source === 'fdj-csv' ? 'fdj-csv' : row.source === 'manual' ? 'manual' : 'api',
      }));
      const revision = createHash('sha256').update(JSON.stringify(history)).digest('hex');
      await tx.officialHistorySnapshot.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } });
      await tx.officialHistorySnapshot.upsert({
        where: { revision }, create: { revision, draws: jsonObjectSchema.parse(history), isCurrent: true }, update: { isCurrent: true },
      });
      await tx.importRun.update({ where: { id: run.id }, data: { status: 'SUCCEEDED', finishedAt: new Date(), insertedCount, updatedCount } });
      return { runId: run.id, insertedCount, updatedCount, totalDraws: history.length, revision };
    }, { timeout: 60_000, maxWait: 10_000 });
  } catch (error: unknown) {
    try {
      await database.importRun.update({ where: { id: run.id }, data: { status: 'FAILED', finishedAt: new Date(), error: 'Import rejected; no official history changes applied' } });
    } catch {
      // Preserve the original failure if the database also rejects the audit update.
    }
    throw error;
  }
};
