/** What every service may use. Services know each other through their constructors, never through globals. */
import type { FastifyBaseLogger } from 'fastify';
import type { ServerConfig } from '../config.ts';
import type { Db } from '../db/index.ts';
import type { ServerClock } from '../lib/clock.ts';
import type { Lookup, Vault } from '../lib/crypto.ts';

export interface Base {
  config: ServerConfig;
  db: Db;
  clock: ServerClock;
  log: Pick<FastifyBaseLogger, 'info' | 'warn' | 'error' | 'debug'>;
  /** Encrypts what must not be readable in the database. */
  vault: Vault;
  /** Finds rows by an address or code without storing it. */
  lookup: Lookup;
}
