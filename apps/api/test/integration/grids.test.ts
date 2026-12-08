import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createDatabase } from '@izeetok/database';
import { createGridRepository, GridLimitError } from '../../src/grids/gridRepository.js';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required for integration tests');

test('saved grids isolate owners, persist edits and flags, and preserve dated play snapshots (rolled back)', async () => {
  const database = createDatabase(connectionString);
  const rollback = new Error('rollback grids fixtures');
  try {
    await database.$transaction(async (tx) => {
      const suffix = randomUUID();
      const user = await tx.user.create({ data: { email: `grids-${suffix}@example.test` } });
      const other = await tx.user.create({ data: { email: `other-grids-${suffix}@example.test`, isAdmin: true } });
      const repository = createGridRepository(tx);
      const saved = await repository.create(user.id, { numbers: [5, 1, 4, 3, 2], stars: [2, 1] });
      assert.deepEqual(saved.numbers, [1, 2, 3, 4, 5]);
      assert.deepEqual(saved.stars, [1, 2]);
      assert.equal(saved.isFavorite, false);
      assert.equal(saved.isPlayed, false);
      assert.equal((await repository.find(user.id, { numbers: [5, 4, 3, 2, 1], stars: [2, 1] }))?.id, saved.id);
      assert.equal(await repository.find(other.id, { numbers: saved.numbers, stars: saved.stars }), null);
      assert.equal(await repository.find(user.id, { numbers: saved.numbers, stars: [11, 12] }), null);
      assert.equal(await repository.delete(other.id, saved.id), false);
      assert.deepEqual(await repository.list(other.id, { limit: 20, offset: 0 }), []);
      assert.equal(await repository.update(other.id, saved.id, { name: 'Stolen', isFavorite: true }), null);
      assert.equal(await repository.update(user.id, randomUUID(), { isPlayed: true }), null);
      const play = await tx.gridPlay.create({ data: { userId: user.id, gridId: saved.id, drawDate: new Date('2026-12-01'), numbers: saved.numbers, stars: saved.stars } });
      const edited = await repository.update(user.id, saved.id, { name: '  Renamed  ', numbers: [10, 20, 30, 40, 50], stars: [11, 12], isFavorite: true, isPlayed: true });
      assert.equal(edited?.name, 'Renamed');
      assert.equal(edited?.isFavorite, true);
      assert.equal(edited?.isPlayed, true);
      const snapshot = await tx.gridPlay.findUniqueOrThrow({ where: { id: play.id } });
      assert.deepEqual(snapshot.numbers, saved.numbers);
      assert.deepEqual(snapshot.stars, saved.stars);
      await repository.update(user.id, saved.id, { isFavorite: false, isPlayed: false, name: null });
      const persisted = (await repository.list(user.id, { limit: 20, offset: 0 }))[0];
      assert.equal(persisted.isFavorite, false);
      assert.equal(persisted.isPlayed, false);
      assert.equal(persisted.name, null);
      assert.deepEqual(persisted.numbers, edited?.numbers);
      assert.equal(await tx.gridPlay.count({ where: { gridId: saved.id } }), 1);
      const duplicate = await repository.create(user.id, { numbers: persisted.numbers, stars: persisted.stars, name: 'Another saved copy' });
      assert.equal(await repository.delete(user.id, saved.id), true);
      assert.equal(await repository.delete(user.id, saved.id), false);
      assert.equal((await repository.find(user.id, { numbers: persisted.numbers, stars: persisted.stars }))?.id, duplicate.id);
      const retained = await tx.gridPlay.findUniqueOrThrow({ where: { id: play.id } });
      assert.equal(retained.gridId, null);
      assert.deepEqual(retained.numbers, snapshot.numbers);
      assert.deepEqual(retained.stars, snapshot.stars);
      throw rollback;
    }, { timeout: 30_000 });
  } catch (error) { if (error !== rollback) throw error; }
  finally { await database.$disconnect(); }
});

test('concurrent creations stop at 50 across all flags, removal frees a slot, and edits remain available', async () => {
  const database = createDatabase(connectionString);
  const user = await database.user.create({ data: { email: `grid-limit-${randomUUID()}@example.test` } });
  const repository = createGridRepository(database);
  const input = { numbers: [1, 2, 3, 4, 5], stars: [1, 2] };
  try {
    await database.savedGrid.createMany({ data: Array.from({ length: 49 }, (_, index) => ({ ...input, userId: user.id, isFavorite: index % 2 === 0, isPlayed: index % 3 === 0 })) });
    const results = await Promise.allSettled(Array.from({ length: 3 }, () => repository.create(user.id, input)));
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    for (const result of results) if (result.status === 'rejected') assert.ok(result.reason instanceof GridLimitError);
    assert.equal(await database.savedGrid.count({ where: { userId: user.id } }), 50);
    const first = (await repository.list(user.id, { limit: 1, offset: 0 }))[0];
    await repository.update(user.id, first.id, { isFavorite: true, isPlayed: true });
    await repository.delete(user.id, first.id);
    const replacement = await repository.create(user.id, { ...input, isFavorite: true });
    assert.equal(replacement.isFavorite, true);
    assert.equal(await database.savedGrid.count({ where: { userId: user.id } }), 50);
    const favorites = await repository.list(user.id, { limit: 100, offset: 0, isFavorite: true });
    assert.ok(favorites.length > 0 && favorites.every((grid) => grid.isFavorite));
    const oldest = await database.savedGrid.findFirstOrThrow({ where: { userId: user.id }, orderBy: { updatedAt: 'asc' } });
    await repository.update(user.id, oldest.id, { name: 'Most recently edited' });
    assert.equal((await repository.list(user.id, { limit: 1, offset: 0 }))[0].id, oldest.id);
  } finally {
    await database.user.delete({ where: { id: user.id } });
    await database.$disconnect();
  }
});
