import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

export const createDatabase = (connectionString: string) => {
  const adapter = new PrismaPg({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    query_timeout: 5_000,
  });
  return new PrismaClient({ adapter });
};

export type Database = ReturnType<typeof createDatabase>;
export type { Prisma } from '../generated/prisma/client.ts';
