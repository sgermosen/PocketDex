import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { projectRoot } from '../src/config.ts';
import { createDb } from '../src/db/client.ts';
import { embeddedDriver } from '../src/db/embedded.ts';
import type { Db, Tx } from '../src/db/index.ts';
import { isUniqueViolation, json } from '../src/db/index.ts';
import { migrate, readMigrations } from '../src/db/migrate.ts';
import { testDb } from './support/db.ts';
import { untilOthersWait } from './support/waiting.ts';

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

// The embedded database has one connection, where nobody ever meets: it would wait here for ever. Rules of our own are tested on both.
// In the job "database" of ci.yml these run in any case: with a mistake in the name of the variable it would be green for nothing.
describe.runIf(process.env.TEST_DATABASE_URL || process.env.GITHUB_JOB === 'database')('on a real PostgreSQL', () => {
  beforeAll(() => expect(db.kind).toBe('postgres'));

  /** What one of them does and another one waits for. */
  const moment = () => {
    let now = (): void => {};
    const come = new Promise<void>((resolve) => {
      now = resolve;
    });
    return { now, come };
  };
  const lock = (t: Tx, id: number) => t.query('SELECT 1 FROM things WHERE id = $1 FOR UPDATE', [id]);

  it('lets two transactions be open at the same moment', async () => {
    const [begun, written, looked] = [moment(), moment(), moment()];
    const [, meanwhile] = await Promise.all([
      db.tx(async (t) => {
        await begun.come;
        await t.query('INSERT INTO things (id) VALUES (900)');
        written.now();
        await looked.come;
      }),
      db.tx(async (t) => {
        await t.query('SELECT 1');
        begun.now();
        await written.come;
        const found = await t.query('SELECT id FROM things WHERE id = 900');
        looked.now();
        return found;
      }),
    ]);
    // the first one was not finished
    expect(meanwhile).toEqual([]);
    expect(await db.query('SELECT id FROM things WHERE id = 900')).toEqual([{ id: 900 }]);
  });

  it('gets out of a real deadlock', async () => {
    await db.query('INSERT INTO things (id) VALUES (901), (902)');
    const bothHoldOne = moment();
    let [attempts, holding] = [0, 0];
    const holdBoth = (first: number, second: number) =>
      db.tx(async (t) => {
        attempts++;
        await lock(t, first);
        if (++holding === 2) bothHoldOne.now();
        await bothHoldOne.come;
        await lock(t, second);
        return first;
      });
    expect(await Promise.all([holdBoth(901, 902), holdBoth(902, 901)])).toEqual([901, 902]);
    expect(attempts).toBeGreaterThan(2);
  });

  it('shows everybody who waits, also behind somebody else', async () => {
    await db.query('INSERT INTO things (id) VALUES (903), (904)');
    const [firstHolds, secondHolds] = [moment(), moment()];
    const done: string[] = [];
    await Promise.all([
      db.tx(async (t) => {
        await lock(t, 903);
        firstHolds.now();
        await untilOthersWait(db, t, 2);
        done.push('first');
      }),
      db.tx(async (t) => {
        await firstHolds.come;
        await lock(t, 904);
        secondHolds.now();
        await lock(t, 903);
        done.push('second');
      }),
      db.tx(async (t) => {
        await secondHolds.come;
        await lock(t, 904);
        done.push('third');
      }),
    ]);
    expect(done).toEqual(['first', 'second', 'third']);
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
    // one switch lets a row forget its hour, for one transaction and nothing else: jobs/cleaning.ts
    const withoutHour = (sql: string) =>
      db.tx(async (t) => {
        await t.query("SELECT set_config('game.forget_hours', 'on', TRUE)");
        return (await t.query(sql)).count;
      });
    const noon = 43_200_000;
    for (const sql of [
      `UPDATE ledger SET at = ${noon}, delta = 500`,
      `UPDATE ledger SET at = ${noon}, reason = 'other'`,
      `UPDATE ledger SET at = ${noon + 1}`,
      `UPDATE ledger SET at = ${noon + 86_400_000}`,
      'UPDATE ledger SET at = at',
      'DELETE FROM ledger',
      'TRUNCATE ledger',
    ]) {
      await expect(withoutHour(sql), sql).rejects.toThrow('append-only');
    }
    expect(await withoutHour(`UPDATE ledger SET at = ${noon}`)).toBe(1);
    expect(await db.query('SELECT at, delta, reason FROM ledger')).toEqual([{ at: noon, delta: 5, reason: 'test' }]);
    await expect(db.query(`UPDATE ledger SET at = ${noon}`)).rejects.toThrow('append-only');
    await db.tx(async (t) => {
      await t.query("SELECT set_config('game.erase', 'on', TRUE)");
      await t.query('DELETE FROM families');
    });
    expect((await db.query('SELECT count(*) AS n FROM ledger'))[0]).toEqual({ n: 0 });
  });
});

it('has no table that the data map does not know: what, why, for how long and who sees it', async () => {
  const fresh = await testDb();
  const tables = await fresh.query<{ name: string }>(
    "SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'",
  );
  await fresh.close();
  const map = readFileSync(join(projectRoot(), 'docs/legal/DATA_MAP.md'), 'utf8');
  // `ledger`, or one of its columns: `accounts.email_enc`
  const known = new Set([...map.matchAll(/`([a-z_]+)[`.]/g)].map(([, name]) => name));
  expect(tables.length).toBeGreaterThan(25);
  const missing = tables.map(({ name }) => name).filter((name) => !known.has(name));
  expect(missing, 'write a line about each of these into docs/legal/DATA_MAP.md').toEqual([]);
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
