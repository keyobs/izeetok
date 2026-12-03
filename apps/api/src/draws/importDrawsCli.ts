import '../loadEnv.js';
import { readFile } from 'node:fs/promises';
import { createDatabase } from '@izeetok/database';
import { readConfig } from '../config.js';
import { importDraws } from './importDraws.js';
import { describeImportFailure } from './importFailure.js';

const database = createDatabase(readConfig(process.env).databaseUrl);
try {
  const path = process.argv[2] ?? new URL('../../../../apps/web/public/results/euromillions_202002.csv', import.meta.url);
  console.log(JSON.stringify(await importDraws(database, await readFile(path, 'utf8')), null, 2));
} catch (error: unknown) {
  console.error(describeImportFailure(error));
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}
