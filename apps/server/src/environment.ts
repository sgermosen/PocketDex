/** Settings of this machine, for the server and for its command line tool. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ServerConfig } from './config.ts';
import { loadConfig, projectRoot } from './config.ts';
import { PlainError } from './lib/plain-error.ts';

/** Reads .env in the root of the repository when there is one. Real environment variables win. */
export function configOfThisMachine(): ServerConfig {
  const file = join(projectRoot(), '.env');
  if (existsSync(file)) process.loadEnvFile(file);
  return loadConfig();
}

/** Mistakes that a person can correct are shown as a sentence, everything else with all details. */
export function explain(error: unknown): string {
  if (error instanceof PlainError) return error.message;
  const { code, message, stack } = (error ?? {}) as NodeJS.ErrnoException;
  if (code === 'EADDRINUSE') return `${message}\nAnother program uses this port. Stop it or choose another PORT`;
  if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === '28P01' || code === '3D000')
    return `The database cannot be reached: ${message || code}\nIs DATABASE_URL right, and is the database running?`;
  if (code === 'ERR_MODULE_NOT_FOUND' && message.includes('pglite'))
    return 'This build has no embedded database. Set DATABASE_URL';
  if (code === '42P01')
    return `The database has no tables of the game yet (${message}). Run the command "migrate" first`;
  return stack ?? String(error);
}
