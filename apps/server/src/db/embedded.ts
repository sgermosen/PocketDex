/** Driver for PGlite: PostgreSQL compiled to WebAssembly, inside this process. For laptops, tests and first runs. */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { PlainError } from '../lib/plain-error.ts';
import type { Driver } from './client.ts';
import { toRows } from './client.ts';

const parsers = { 20: Number, 1700: Number, 1082: (text: string) => text };

export interface EmbeddedOptions {
  /** Folder of the database. Without it everything stays in memory. */
  folder?: string;
  /** Copy of another embedded database to start from. */
  template?: Blob;
  /** How long to wait for another process that still uses the folder. */
  patienceMs?: number;
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};

/** Two processes on one folder would destroy it. A restarting server gets a moment to let go. */
async function lockFolder(folder: string, patienceMs: number): Promise<() => void> {
  const file = `${folder}.lock`;
  const until = Date.now() + patienceMs;
  mkdirSync(dirname(folder), { recursive: true });
  for (;;) {
    try {
      writeFileSync(file, String(process.pid), { flag: 'wx' });
      return () => rmSync(file, { force: true });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
    const owner = Number(readFileSync(file, 'utf8')) || 0;
    if (!alive(owner) || owner === process.pid) rmSync(file, { force: true });
    else if (Date.now() >= until)
      throw new PlainError(
        `The embedded database in ${folder} is used by process ${owner}. Stop that server first or set DATABASE_URL`,
      );
    else await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

export async function embeddedDriver({
  folder,
  template,
  patienceMs = 5_000,
}: EmbeddedOptions = {}): Promise<Driver & { raw: PGlite }> {
  const { PGlite } = await import('@electric-sql/pglite');
  const unlock = folder ? await lockFolder(folder, patienceMs) : () => {};
  if (folder) mkdirSync(folder, { recursive: true });
  const raw = await PGlite.create({
    dataDir: folder ?? 'memory://',
    parsers,
    ...(template ? { loadDataDir: template } : {}),
  });

  type Runner = Pick<PGlite, 'query'>;
  const run = async (target: Runner, sql: string, params: readonly unknown[]) => {
    const r = await target.query<Record<string, unknown>>(sql, params as unknown[]);
    return toRows<unknown>(r.rows, r.rows.length || (r.affectedRows ?? 0));
  };
  return {
    kind: 'embedded',
    raw,
    query: (sql, params) => run(raw, sql, params),
    transaction: (work) =>
      raw.transaction((t) =>
        work({
          query: async <T>(sql: string, params: readonly unknown[] = []) =>
            (await run(t as Runner, sql, params)) as never as ReturnType<typeof toRows<T>>,
          script: async (sql) => void (await t.exec(sql)),
        }),
      ),
    listen: async (channel, onMessage) => {
      const stop = await raw.listen(channel, onMessage);
      return () => stop();
    },
    async close() {
      if (!raw.closed) await raw.close();
      unlock();
    },
  };
}
