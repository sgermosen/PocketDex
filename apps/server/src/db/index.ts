import { join } from 'node:path';
import type { ServerConfig } from '../config.ts';
import type { Db } from './client.ts';
import { createDb } from './client.ts';
import { embeddedDriver } from './embedded.ts';
import { postgresDriver } from './postgres.ts';

export type { Db, Queryable, Rows, Tx } from './client.ts';
export { isUniqueViolation, json, sqlState } from './client.ts';
export { migrate } from './migrate.ts';

/** PostgreSQL when DATABASE_URL is set, otherwise the embedded database: in memory for tests, in a folder for people. */
export async function openDb(
  config: Pick<ServerConfig, 'databaseUrl' | 'dataDir' | 'env'>,
  onError?: (error: Error) => void,
): Promise<Db> {
  if (config.databaseUrl) return createDb(postgresDriver({ url: config.databaseUrl, ...(onError ? { onError } : {}) }));
  return createDb(await embeddedDriver(config.env === 'test' ? {} : { folder: join(config.dataDir, 'pg') }));
}
