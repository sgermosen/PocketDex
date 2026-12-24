/**
 * Applies migrations/NNN_name.sql in the order of their numbers, each exactly once.
 * 001-009 foundation, 010-019 social, 020-029 admin. A migration that has been released is never edited.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sha256Hex } from '../lib/crypto.ts';
import { PlainError } from '../lib/plain-error.ts';
import type { Db } from './client.ts';

/** Next to this file in the sources, next to main.js in dist/ (build.mjs copies it there). */
export const migrationsFolder = (): string => fileURLToPath(new URL('./migrations/', import.meta.url));

export interface Migration {
  id: number;
  name: string;
  sql: string;
  checksum: string;
}

export function readMigrations(folder = migrationsFolder()): Migration[] {
  const list = readdirSync(folder)
    .filter((f) => f.endsWith('.sql'))
    .map((name): Migration => {
      const id = /^(\d{3})_[a-z0-9_]+\.sql$/.exec(name)?.[1];
      if (!id) throw new Error(`${name}: migrations are named like 010_friends.sql`);
      const sql = readFileSync(`${folder}/${name}`, 'utf8').replaceAll('\r\n', '\n');
      return { id: Number(id), name, sql, checksum: sha256Hex(sql) };
    })
    .sort((a, b) => a.id - b.id);
  list.forEach((m, i) => {
    if (list[i + 1]?.id === m.id) throw new Error(`Two migrations have the number ${m.id}`);
  });
  if (!list.length) throw new Error(`No migrations in ${folder}`);
  return list;
}

/** Any fixed number: processes that start together wait for each other here. */
const LOCK = 5_640_001;

/** Returns the names of the migrations that were applied now. All of them succeed or none. */
export async function migrate(db: Db, now: number, migrations = readMigrations()): Promise<string[]> {
  return db.tx(async (t) => {
    // a new index on a big table takes its time, and the other processes wait for the first one until it is done
    await t.script('SET LOCAL statement_timeout = 0; SET LOCAL lock_timeout = 0');
    await t.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
    // but a table that somebody holds must not stop the players behind us for long
    await t.script("SET LOCAL lock_timeout = '10s'");
    await t.script(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at BIGINT NOT NULL)`);
    const rows = await t.query<{ id: number; checksum: string }>('SELECT id, checksum FROM schema_migrations');
    const done = new Map(rows.map((r) => [r.id, r.checksum]));
    const applied: string[] = [];
    for (const m of migrations) {
      const known = done.get(m.id);
      if (known !== undefined) {
        if (known !== m.checksum)
          throw new PlainError(
            `${m.name} was changed after it had been applied. Add a new migration instead (on a laptop you may also delete .data/pg)`,
          );
        continue;
      }
      try {
        await t.script(m.sql);
      } catch (error) {
        throw new Error(`${m.name}: ${(error as Error).message}`, { cause: error });
      }
      await t.query('INSERT INTO schema_migrations (id, name, checksum, applied_at) VALUES ($1, $2, $3, $4)', [
        m.id,
        m.name,
        m.checksum,
        now,
      ]);
      applied.push(m.name);
    }
    return applied;
  });
}
