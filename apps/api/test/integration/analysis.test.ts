import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createDatabase } from '@izeetok/database';
import { EVALUATION_VERSION, FEATURE_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { importDraws } from '../../src/draws/importDraws.js';
import { createAnalysisService, HistoryChangedError } from '../../src/analysis/analysisService.js';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required for integration tests');

test('CSV import, concurrent canonical evaluations and corrected official history use real transactions', async () => {
  const database = createDatabase(connectionString);
  const prefix = randomUUID().replaceAll('-', '');
  const ids = [`fixture-${prefix}-1`, `fixture-${prefix}-2`, `fixture-${prefix}-3`];
  const header = 'annee_numero_de_tirage;date_de_tirage;boules_gagnantes_en_ordre_croissant;etoiles_gagnantes_en_ordre_croissant';
  const csv = `${header}\n${ids[0]};14/07/2096;-1-10-20-30-50-;-1-12-\n${ids[1]};17/07/2096;-5-15-25-35-45-;-2-8-\n${ids[2]};20/07/2096;-1-10-20-30-50-;-1-12-\n`;
  const previous = await database.officialHistorySnapshot.findFirst({ where: { isCurrent: true } });
  const keysBefore = new Set((await database.grid.findMany({ select: { key: true } })).map(({ key }) => key));
  const runsBefore = new Set((await database.importRun.findMany({ select: { id: true } })).map(({ id }) => id));
  const revisions: string[] = [];
  try {
    const first = await importDraws(database, csv);
    revisions.push(first.revision);
    assert.equal(first.insertedCount, 3);
    const sharedKey = '1,10,20,30,50|1,12';
    assert.equal(await database.grid.count({ where: { key: sharedKey } }), 1);
    await database.grid.update({ where: { key: sharedKey }, data: { featureVersion: 'fixture-outdated' } });
    const repeated = await importDraws(database, csv);
    assert.equal(repeated.insertedCount, 0);
    assert.equal(repeated.updatedCount, 0);
    assert.equal(repeated.revision, first.revision);
    assert.equal((await database.grid.findUniqueOrThrow({ where: { key: sharedKey } })).featureVersion, FEATURE_VERSION);
    const service = createAnalysisService(database);
    const anotherInstance = createAnalysisService(database);
    const input = { numbers: [3, 7, 19, 31, 42] as [number, number, number, number, number], stars: [2, 9] as [number, number] };
    const reordered = { numbers: [42, 3, 31, 7, 19] as [number, number, number, number, number], stars: [9, 2] as [number, number] };
    const [a, b] = await Promise.all([service.evaluate(input, first.revision), anotherInstance.evaluate(reordered, first.revision)]);
    assert.deepEqual(a, b);
    assert.equal(await database.gridEvaluation.count({ where: { gridKey: a.gridKey, historyRevision: first.revision, algorithmVersion: EVALUATION_VERSION } }), 1);
    assert.equal(await database.draw.count({ where: { id: { in: ids } } }), 3);
    assert.equal(await database.grid.count({ where: { key: a.gridKey } }), 1);
    const corrected = await importDraws(database, csv.replace('-1-10-20-30-50-', '-2-10-20-30-50-'));
    revisions.push(corrected.revision);
    assert.equal(corrected.updatedCount, 1);
    assert.notEqual(corrected.revision, first.revision);
    await assert.rejects(() => service.evaluate(input, first.revision), HistoryChangedError);
    await service.evaluate(input, corrected.revision);
    assert.equal(await database.gridEvaluation.count({ where: { gridKey: a.gridKey, historyRevision: { in: revisions } } }), 2);
    await assert.rejects(() => importDraws(database, `${csv}${ids[0]};14/07/2096;-1-10-20-30-50-;-1-12-\n`));
    // The first row would change back, then the second violates the unique date.
    // Both changes must roll back, including any catalogue changes.
    await assert.rejects(() => importDraws(database, csv.replace(ids[1], `fixture-${prefix}-conflict`)));
    assert.equal((await service.history()).revision, corrected.revision);
    assert.equal((await database.draw.findUniqueOrThrow({ where: { id: ids[0] } })).numbers[0], 2);
    assert.equal(await database.draw.count({ where: { id: { in: ids } } }), 3);
  } finally {
    await database.$transaction(async (tx) => {
      await tx.gridEvaluation.deleteMany({ where: { historyRevision: { in: revisions } } });
      await tx.officialHistorySnapshot.deleteMany({ where: { revision: { in: revisions } } });
      await tx.draw.deleteMany({ where: { id: { in: ids } } });
      const newKeys = (await tx.grid.findMany({ select: { key: true } })).map(({ key }) => key).filter((key) => !keysBefore.has(key));
      await tx.grid.deleteMany({ where: { key: { in: newKeys } } });
      const newRuns = (await tx.importRun.findMany({ select: { id: true } })).map(({ id }) => id).filter((id) => !runsBefore.has(id));
      await tx.importRun.deleteMany({ where: { id: { in: newRuns } } });
      if (previous) await tx.officialHistorySnapshot.update({ where: { revision: previous.revision }, data: { isCurrent: true } });
    });
    await database.$disconnect();
  }
});
