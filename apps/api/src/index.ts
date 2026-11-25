import './loadEnv.js';
import { createDatabase } from '@izeetok/database';
import { buildApp } from './app.js';
import { readConfig } from './config.js';
import { createDrawRepository } from './draws/drawRepository.js';

const config = readConfig(process.env);
const database = createDatabase(config.databaseUrl);
const app = buildApp({
  draws: createDrawRepository(database),
  checkDatabase: async () => { await database.$queryRaw`SELECT 1`; },
  closeDatabase: () => database.$disconnect(),
  corsOrigins: config.corsOrigins,
  logger: true,
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().catch((error: unknown) => {
      app.log.error(error);
      process.exitCode = 1;
    });
  });
}

try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
