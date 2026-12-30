import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/db/client.ts';
import { embeddedDriver } from '../src/db/embedded.ts';
import type { Db } from '../src/db/index.ts';
import { isUniqueViolation, json } from '../src/db/index.ts';
import { migrate, readMigrations } from '../src/db/migrate.ts';
import { testDb } from './support/db.ts';

let db: Db;
beforeAll(async () => {
  db = await testDb();
  await db.query('CREATE TABLE things (id INTEGER PRIMARY KEY, day DATE, at BIGINT, data JSONB, tags TEXT[])');
});
afterAll(() => db.close());

describe('the database interface', () => {
  it('returns numbers, days and JSON as the code expects them', async () => {
    const rows = await db.query(
      'INSERT INTO things VALUES ($1, $2, $3, $4, $5) RETURNING *, (SELECT count(*) FROM things) AS n',
      [1, '2026-12-24', 1_798_156_800_000, json([{ a: 1.5 }]), ['x', 'y']],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({
      id: 1,
      day: '2026-12-24',
      at: 1_798_156_800_000,
      data: [{ a: 1.5 }],
      tags: ['x', 'y'],
      n: 0,
    });
    expect((await db.query('UPDATE things SET at = at + 1')).count).toBe(1);
    expect((await db.query('DELETE FROM things WHERE id = 99')).count).toBe(0);
  });

  it('writes everything or nothing, and runs afterCommit only after a commit', async () => {
    const log: string[] = [];
    await expect(
      db.tx(async (t) => {
        await t.query('INSERT INTO things (id) VALUES (2)');
        t.afterCommit(() => log.push('never'));
        throw new Error('changed my mind');
      }),
    ).rejects.toThrow('changed my mind');
    expect(await db.query('SELECT 1 FROM things WHERE id = 2')).toHaveLength(0);
    const result = await db.tx(async (t) => {
      await t.query('INSERT INTO things (id) VALUES (2)');
      t.afterCommit(() => log.push('after'));
      log.push('inside');
      return 'done';
    });
    expect(result).toBe('done');
    expect(log).toEqual(['inside', 'after']);
  });

  it('refuses a query beside an open transaction instead of waiting for ever', async () => {
    await expect(db.tx(() => db.query('SELECT 1'))).rejects.toThrow('Use its handle');
    await expect(db.tx(() => db.tx(async () => 1))).rejects.toThrow('Use its handle');
  });

  it('tells a unique violation from other errors', async () => {
    const error = await db.query('INSERT INTO things (id) VALUES (1)').then(
      () => null,
      (e: unknown) => e,
    );
    expect(isUniqueViolation(error)).toBe(true);
    expect(isUniqueViolation(error, 'things_pkey')).toBe(true);
    expect(isUniqueViolation(error, 'something_else')).toBe(false);
  });

  it('tries again after a deadlock', async () => {
    let tries = 0;
    const result = await db.tx(async (t) => {
      tries++;
      await t.query('SELECT 1');
      if (tries < 3) throw Object.assign(new Error('deadlock detected'), { code: '40P01' });
      return tries;
    });
    expect(result).toBe(3);
  });

  it('delivers notifications on commit, to everybody who listens', async () => {
    const got: unknown[] = [];
    const stop = await db.listen('test_channel', (payload) => got.push(payload));
    await db.tx(async (t) => {
      await t.notify('test_channel', { n: 1 });
      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(got).toEqual([]);
    });
    await db.notify('test_channel', { n: 2 });
    await expect.poll(() => got).toEqual([{ n: 1 }, { n: 2 }]);
    await stop();
    await db.notify('test_channel', { n: 3 });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(got).toHaveLength(2);
  });
});

describe('migrations', () => {
  it('are applied once', async () => {
    expect(await migrate(db, 5)).toEqual([]);
    const rows = await db.query('SELECT id FROM schema_migrations ORDER BY id');
    expect(rows.map((r) => r.id)).toEqual(readMigrations().map((m) => m.id));
  });

  it('accept files that colleagues add in a lower range later', async () => {
    const extra = (id: number, sql: string) => ({ id, name: `${id}.sql`, sql, checksum: sql });
    const all = readMigrations();
    expect(await migrate(db, 5, [...all, extra(920, 'CREATE TABLE b (id INTEGER)')])).toEqual(['920.sql']);
    expect(
      await migrate(db, 6, [
        ...all,
        extra(910, 'CREATE TABLE a (id INTEGER)'),
        extra(920, 'CREATE TABLE b (id INTEGER)'),
      ]),
    ).toEqual(['910.sql']);
  });

  it('may take their time, but do not hold up the players', async () => {
    const id = 930;
    const sql = `CREATE TABLE limits AS SELECT current_setting('statement_timeout') AS statement, current_setting('lock_timeout') AS lock`;
    await migrate(db, 5, [...readMigrations(), { id, name: '930.sql', sql, checksum: sql }]);
    expect(await db.query('SELECT * FROM limits')).toEqual([{ statement: '0', lock: '10s' }]);
  });

  it('refuse a file that was edited after it had been applied, and roll back broken ones', async () => {
    const [first, ...rest] = readMigrations();
    await expect(migrate(db, 5, [{ ...first!, checksum: 'other' }, ...rest])).rejects.toThrow(
      'was changed after it had been applied',
    );
    const broken = {
      id: 930,
      name: '930_broken.sql',
      sql: 'CREATE TABLE half (id INTEGER); CREATE TABLE half (id INTEGER);',
      checksum: 'x',
    };
    await expect(migrate(db, 5, [...readMigrations(), broken])).rejects.toThrow('930_broken.sql');
    expect(await db.query("SELECT to_regclass('half') AS t")).toEqual([{ t: null }]);
  });

  it('keep the ledger append-only', async () => {
    await db.query(
      "INSERT INTO families (id, name_enc, created_at, last_day, cap_cents) VALUES ('00000000-0000-4000-8000-000000000001', 'Clover', 1, '2026-01-01', 1000)",
    );
    await db.query(
      "INSERT INTO players (id, family_id, role, friend_code, state, guard, created_at) VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'kid', 'X', $1, '{}', 1)",
      [json({ level: 3, profile: { nickname: 'Little Lantern', ageBand: 'kid', avatar: { hair: 'bob' } } })],
    );
    expect(await db.query('SELECT nickname, age_band, level, avatar FROM players')).toEqual([
      { nickname: 'Little Lantern', age_band: 'kid', level: 3, avatar: { hair: 'bob' } },
    ]);
    await db.query(
      "INSERT INTO ledger (player_id, at, currency, delta, reason) VALUES ('00000000-0000-4000-8000-000000000002', 1, 'buttons', 5, 'test')",
    );
    for (const sql of [
      'UPDATE ledger SET delta = 500',
      'DELETE FROM ledger',
      'TRUNCATE ledger',
      'DELETE FROM families',
    ]) {
      await expect(db.query(sql), sql).rejects.toThrow('append-only');
    }
    await db.tx(async (t) => {
      await t.query("SELECT set_config('game.erase', 'on', TRUE)");
      await t.query('DELETE FROM families');
    });
    expect((await db.query('SELECT count(*) AS n FROM ledger'))[0]).toEqual({ n: 0 });
  });
});

// a database is created on the disk and opened again: seconds on a quiet computer, a minute on one that has no time
it('protects the folder of the embedded database from a second process', { timeout: 180_000 }, async () => {
  const folder = join(mkdtempSync(join(tmpdir(), 'game-pg-')), 'pg');
  const first = createDb(await embeddedDriver({ folder }));
  await first.query('CREATE TABLE kept (id INTEGER)');
  await first.close();
  // the process that runs this test file is alive and is not us
  writeFileSync(`${folder}.lock`, String(process.ppid));
  await expect(embeddedDriver({ folder, patienceMs: 150 })).rejects.toThrow(`is used by process ${process.ppid}`);
  // nobody has this number: the last server was killed
  writeFileSync(`${folder}.lock`, String(2 ** 30));
  const again = createDb(await embeddedDriver({ folder }));
  expect(await again.query('SELECT * FROM kept')).toEqual([]);
  await again.close();
  expect(existsSync(`${folder}.lock`)).toBe(false);
  rmSync(join(folder, '..'), { recursive: true, force: true });
});
