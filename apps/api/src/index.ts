import './loadEnv.js';
import { existsSync, readFileSync } from 'node:fs';
// Vercel requires a direct framework import in its detected entrypoint.
import 'fastify';
import { createDatabase } from '@izeetok/database';
import { buildApp } from './buildApp.js';
import { readConfig } from './config.js';
import { createDrawRepository } from './draws/drawRepository.js';
import { createUserRepository } from './users/userRepository.js';
import { createSessionRepository } from './auth/sessionRepository.js';
import { createAuthentication } from './auth/authentication.js';
import { createAnalysisService } from './analysis/analysisService.js';
import { createGridRepository } from './grids/gridRepository.js';

const config = readConfig(process.env);
const database = createDatabase(config.databaseUrl);
const app = buildApp({
  // The same path works from src/index.ts on Vercel and dist/index.js locally.
  deploymentManifest: existsSync(new URL('../dist/pulsepit-deployment.json', import.meta.url))
    ? readFileSync(new URL('../dist/pulsepit-deployment.json', import.meta.url), 'utf8')
    : undefined,
  analysis: createAnalysisService(database),
  grids: createGridRepository(database),
  draws: createDrawRepository(database),
  checkDatabase: async () => { await database.$queryRaw`SELECT 1`; },
  closeDatabase: () => database.$disconnect(),
  corsOrigins: config.corsOrigins,
  logger: true,
  authentication: createAuthentication(database, (work) => database.$transaction(work)),
  userManagement: {
    users: createUserRepository(database),
    sessions: createSessionRepository(database),
    accessCookieName: config.accessCookieName,
  },
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().catch((error: unknown) => {
      app.log.error(error);
      process.exitCode = 1;
    });
  });
}

// Vercel captures listen() without emitting "listening" during module import.
app.listen({ port: config.port, host: config.host }, (error) => {
  if (!error) return;
  app.log.error(error);
  void app.close().catch((closeError: unknown) => app.log.error(closeError));
  process.exitCode = 1;
});
