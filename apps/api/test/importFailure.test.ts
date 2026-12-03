import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeImportFailure } from '../src/draws/importFailure.js';

test('import failures identify transaction, migration and file errors without leaking credentials', () => {
  for (const code of ['P2028', 'P2021', 'P2022', 'ENOENT', '28P01']) {
    const error = Object.assign(new Error('postgresql://private-user:private-password@private-host/database'), { code });
    const message = describeImportFailure(error);
    assert.ok(message.includes(`[${code}]`));
    assert.ok(!message.includes('private-'));
  }
  assert.match(describeImportFailure({ cause: { code: 'ETIMEDOUT' } }), /timed out/);
  for (const error of [null, 'private-password', new Error('private-password'), { code: 'private-password' }]) {
    assert.ok(!describeImportFailure(error).includes('private-password'));
  }
});
