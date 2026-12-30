/** What every command of the tool looks like, and how it gets hold of a server. */
import { createAdapters } from '../adapters-factory.ts';
import { buildApp } from '../app.ts';
import type { ServerConfig } from '../config.ts';
import type { Db } from '../db/index.ts';
import { migrate, openDb } from '../db/index.ts';
import type { ServerClock } from '../lib/clock.ts';
import { systemClock } from '../lib/clock.ts';
import { PlainError } from '../lib/plain-error.ts';
import type { Services } from '../services/index.ts';

export interface CliCommand {
  name: string;
  /** What stands behind the name, for example "<email>". */
  takes?: string;
  /** One sentence for the list of commands. */
  about: string;
  /** Returns the exit code of the process: 0 is good, 1 means that something was found or failed. */
  run(args: readonly string[], setting: Setting): Promise<number>;
}

/** Everything that a command may touch besides the database. Tests bring their own. */
export interface Setting {
  /** Read only when a command asks for it: `keys` has to work before there are any settings. */
  config(): ServerConfig;
  /** Results go here, so that they can be written into a file. */
  say(text: string): void;
  /** Everything that went wrong. */
  complain(text: string): void;
  /** For a command that rests in between, and only a test has no time for that. */
  wait?(ms: number): Promise<unknown>;
}

/** The person typed something that cannot work. Shown together with the usage. */
export class UsageError extends PlainError {}

export async function withDb<T>(config: ServerConfig, work: (db: Db) => Promise<T>): Promise<T> {
  const db = await openDb(config);
  try {
    return await work(db);
  } finally {
    await db.close();
  }
}

export interface ServerOptions {
  clock?: ServerClock;
  /** Log lines of the server that somebody at the terminal has to know about. */
  complain(text: string): void;
}

/** The whole server with all its areas, but without a port and without background jobs. */
export function withServer<T>(
  config: ServerConfig,
  { clock = systemClock, complain }: ServerOptions,
  work: (services: Services) => Promise<T>,
): Promise<T> {
  return withDb(config, async (db) => {
    await migrate(db, Date.now());
    const app = await buildApp(
      { ...config, logLevel: 'warn' },
      {
        db,
        clock,
        adapters: (log) => createAdapters(config, log),
        logStream: { write: (line) => complain(line.trimEnd()) },
      },
    );
    try {
      await app.ready();
      return await work(app.services);
    } finally {
      await app.close();
    }
  });
}
