import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readConfig } from '../src/config.js';

const env = { DATABASE_URL: 'postgresql://localhost/izeetok' };

test('local defaults and explicit origins are parsed', () => {
  const config = readConfig(env);
  assert.equal(config.port, 3001);
  assert.equal(config.host, '127.0.0.1');
  assert.deepEqual(config.corsOrigins, ['http://localhost:5173']);
  assert.deepEqual(readConfig({ ...env, CORS_ORIGINS: 'https://a.example, https://b.example' }).corsOrigins,
    ['https://a.example', 'https://b.example']);
});

test('production has no implicit trusted web origin', () => {
  assert.deepEqual(readConfig({ ...env, NODE_ENV: 'production' }).corsOrigins, []);
  assert.equal(readConfig({ ...env, NODE_ENV: 'production' }).accessCookieName, '__Host-access_token');
  assert.equal(readConfig(env).accessCookieName, 'access_token');
});

test('invalid configuration is rejected without disclosing a connection URL', () => {
  assert.throws(() => readConfig({}), /DATABASE_URL is required/);
  assert.throws(() => readConfig({ DATABASE_URL: 'private-invalid-value' }), /^Error: DATABASE_URL must be a valid PostgreSQL URL$/);
  assert.throws(() => readConfig({ DATABASE_URL: 'https://localhost' }), /must use PostgreSQL/);
  for (const PORT of ['0', '65536', 'NaN', '3.5']) assert.throws(() => readConfig({ ...env, PORT }), /PORT/);
  for (const CORS_ORIGINS of ['*', 'https://example.com/path', 'https://example.com/', 'file:///tmp']) {
    assert.throws(() => readConfig({ ...env, CORS_ORIGINS }), /exact HTTP origins/);
  }
});
