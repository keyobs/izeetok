import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('entrypoint finishes importing when Vercel captures the HTTP listener', () => {
  const entrypoint = new URL('../src/index.ts', import.meta.url).href;
  const probe = `
    import assert from 'node:assert/strict';
    import http from 'node:http';
    const originalListen = http.Server.prototype.listen;
    let captured;
    let resolveCapture;
    const capture = new Promise((resolve) => { resolveCapture = resolve; });
    http.Server.prototype.listen = function () {
      captured = this;
      http.Server.prototype.listen = originalListen;
      resolveCapture();
      return this;
    };
    const deadline = setTimeout(() => {
      console.error('Entrypoint import blocked by intercepted listen()');
      process.exit(1);
    }, 5000);
    try {
      await import(${JSON.stringify(entrypoint)});
      await capture;
      assert.ok(captured instanceof http.Server);
      assert.equal(captured.listening, false);
    } finally {
      clearTimeout(deadline);
      http.Server.prototype.listen = originalListen;
    }
  `;
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', probe], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test', CORS_ORIGINS: '' },
    encoding: 'utf8',
    timeout: 10_000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
