import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { writeBeaconManifest } from '@keyobs/pulsepit-beacon/static';

const root = fileURLToPath(new URL('../', import.meta.url));
const targets = process.argv.slice(2);
if (targets.some((target) => !['web', 'api'].includes(target))) {
  throw new Error('Beacon targets must be web or api');
}

function checkoutCommit() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// Pages supplies PULSEPIT_ENV;
// The checkout SHA is used locally and for manually selected Pages refs.
const environment = process.env.PULSEPIT_ENV || process.env.VERCEL_ENV || 'development';
const commit = process.env.VERCEL_GIT_COMMIT_SHA || checkoutCommit();
for (const target of targets.length ? targets : ['web', 'api']) {
  const app = JSON.parse(await readFile(new URL(`../apps/${target}/package.json`, import.meta.url), 'utf8'));
  await writeBeaconManifest(
    fileURLToPath(new URL(`../apps/${target}/dist/pulsepit-deployment.json`, import.meta.url)),
    {
      name: `izeetok-${target}`,
      version: app.version,
      env: environment === 'preview' ? 'staging' : environment,
      commit,
      // A build timestamp is not a deployment timestamp.
      deployedAt: null,
    },
  );
}
console.log('Pulsepit deployment metadata generated.');
