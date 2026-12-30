/** Work in the background: one process at a time, and nothing is lost when something breaks. */
import { BALANCE, DAY, HOUR, MINUTE } from '@game/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/adapters.ts';
import { removeExpired, removeOld } from '../src/jobs/cleaning.ts';
import { sealAgain } from '../src/jobs/keys.ts';
import { rollUpMetrics } from '../src/jobs/metrics.ts';
import { JobRunner } from '../src/jobs/runner.ts';
import { parseKeyRing, Vault } from '../src/lib/crypto.ts';
import { Outbox } from '../src/services/outbox.ts';
import { buy, buyer, pass } from './shop/support.ts';
import { colleague, invited } from './support/staff.ts';
import type { World } from './support/world.ts';
import { startWorld } from './support/world.ts';

let world: World;
beforeEach(async () => {
  world = await startWorld();
});
afterEach(() => world.close());

const count = async (table: string): Promise<number> =>
  (await world.db.query<{ n: number }>(`SELECT count(*) AS n FROM ${table}`))[0]!.n;

describe('the job runner', () => {
  it('runs every job when it is due, and only in one process', async () => {
    const { base } = world.services;
    const runs: string[] = [];
    const processes = ['a', 'b', 'c'].map((name) => {
      const runner = new JobRunner(base);
      runner.add({ name: 'test', everyMs: HOUR, run: async () => `${runs.push(name)} runs` });
      return runner;
    });
    await Promise.all(processes.map((p) => p.runDue()));
    expect(runs).toHaveLength(1);
    world.clock.advance(HOUR - 1);
    await Promise.all(processes.map((p) => p.runDue()));
    expect(runs).toHaveLength(1);
    world.clock.advance(1);
    await Promise.all(processes.map((p) => p.runDue()));
    expect(runs).toHaveLength(2);
    expect(await processes[0]!.status()).toContainEqual({
      name: 'test',
      ok: true,
      lastRun: world.clock.now(),
      detail: '2 runs',
    });
  });

  it('goes on after a job that failed or died', async () => {
    const { base } = world.services;
    const runner = new JobRunner(base);
    let broken = true;
    const done: string[] = [];
    runner.add(
      { name: 'broken', everyMs: MINUTE, run: async () => (broken ? Promise.reject(new Error('no luck')) : 'fine') },
      { name: 'next', everyMs: MINUTE, run: async () => `${done.push('next')}` },
    );
    await runner.runDue();
    expect(done).toEqual(['next']);
    expect(await runner.status()).toContainEqual(
      expect.objectContaining({ name: 'broken', ok: false, detail: 'no luck' }),
    );
    broken = false;
    // another process took the lease and was switched off in the middle
    await world.db.query("UPDATE jobs SET next_run = 0, lease_until = $1 WHERE name = 'broken'", [
      world.clock.now() + 10 * MINUTE,
    ]);
    world.clock.advance(5 * MINUTE);
    await runner.runDue();
    expect(await runner.status()).toContainEqual(expect.objectContaining({ name: 'broken', ok: false }));
    world.clock.advance(5 * MINUTE);
    await runner.runDue();
    expect(await runner.status()).toContainEqual(expect.objectContaining({ name: 'broken', ok: true, detail: 'fine' }));
    expect(() => runner.add({ name: 'next', everyMs: 1, run: async () => '' })).toThrow('two jobs called next');
  });

  it('lets the running job finish when the server stops, and begins no other', async () => {
    const runner = new JobRunner(world.services.base);
    const log: string[] = [];
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let runs = 0;
    const long = async () => {
      if (++runs === 2) await gate;
      return `${log.push('long')}`;
    };
    runner.add(
      { name: 'long', everyMs: 0, run: long },
      { name: 'after', everyMs: 0, run: async () => `${log.push('after')}` },
    );
    // the second round waits for the first one, and stop() has to know about both
    void runner.runDue();
    void runner.runDue();
    await expect.poll(() => runs).toBe(2);
    const stopped = runner.stop().then(() => log.push('stopped'));
    release();
    await stopped;
    expect(log).toEqual(['long', 'after', 'long', 'stopped']);
  });

  it('has work for every part of the foundation, and all of it runs on an empty and on a full server', async () => {
    const { jobs } = world.services;
    await jobs.runDue();
    const parent = await buyer(world);
    await world.kid(parent);
    await buy(world, parent, pass(world).id);
    world.clock.advance(2 * DAY);
    await jobs.runDue();
    const status = await jobs.status();
    expect(status.map((s) => s.name).sort()).toEqual(
      expect.arrayContaining([
        'data keys',
        'deletions',
        'expired',
        'inactive families',
        'limits',
        'mail',
        'metrics',
        'old',
        'old orders',
        'orders',
        'refunds',
        'seeds',
        'unconfirmed',
      ]),
    );
    expect(status.filter((s) => !s.ok)).toEqual([]);
    expect(status.every((s) => s.lastRun === world.clock.now() && s.detail)).toBe(true);
  });
});

describe('cleaning up', () => {
  it('removes everything whose time is over', async () => {
    const parent = await world.parent();
    await world.phone().work();
    await parent.ok('POST /v1/family/invite');
    await parent.play({ type: 'tick', activeMs: 0 });
    for (const table of ['challenges', 'nonces', 'pair_codes', 'command_ids'])
      expect(await count(table), table).toBeGreaterThan(0);
    await removeExpired(world.services.base);
    expect(await count('command_ids')).toBe(1);
    world.clock.advance(11 * MINUTE);
    await removeExpired(world.services.base);
    for (const table of ['challenges', 'nonces', 'pair_codes']) expect(await count(table), table).toBe(0);
    // ids of commands are needed as long as a phone may repeat them
    expect(await count('command_ids')).toBe(1);
    world.clock.advance(BALANCE.trust.maxAgeMs + 2 * DAY);
    await removeExpired(world.services.base);
    for (const table of ['command_ids', 'email_tokens']) expect(await count(table), table).toBe(0);
    expect(await count('sessions')).toBe(1);
    world.clock.advance(400 * DAY);
    await removeExpired(world.services.base);
    expect(await count('sessions')).toBe(0);
    await removeOld(world.services.base);
    for (const table of ['player_days', 'signals', 'family_seeds', 'devices'])
      expect(await count(table), table).toBe(0);
    expect(await count('families')).toBe(1);
  });

  it('keeps the days that grown-ups can still see in their report', async () => {
    const parent = await world.parent();
    world.clock.advance(5 * MINUTE);
    await parent.play({ type: 'outing.start', together: false }, { type: 'tick', activeMs: MINUTE });
    const days = async () =>
      (await world.db.query('SELECT 1 FROM player_days WHERE player_id = $1', [parent.id])).length;
    world.clock.advance(90 * DAY);
    await removeOld(world.services.base);
    expect(await days()).toBe(1);
    world.clock.advance(DAY);
    await removeOld(world.services.base);
    expect(await days()).toBe(0);
  });

  it('forgets what a colleague did after 24 months, and who has left with the last line about them', async () => {
    const { audit, base } = world.services;
    const boss = await colleague(world, 'owner');
    expect(await count('staff_sessions')).toBe(1);
    world.clock.advance(8 * HOUR);
    await removeExpired(base);
    expect(await count('staff_sessions')).toBe(0);

    // three have left: one did something, one was changed, one had asked for something. One only makes a break
    const [did, changed, asked] = await Promise.all(
      (['a', 'b', 'c'] as const).map((n) => invited(world, 'viewer', `${n}@example.com`)),
    );
    const ids = await world.db.query<{ id: string }>("SELECT id FROM staff WHERE role = 'viewer'");
    expect([did, changed, asked]).toHaveLength(ids.length);
    const [one, two, three] = ids.map((row) => row.id) as [string, string, string];
    await world.db.query("UPDATE staff SET disabled = TRUE WHERE role = 'viewer'");
    const { email } = await invited(world, 'editor');
    const people = async () =>
      (await world.db.query<{ id: string }>('SELECT id FROM staff')).map((row) => row.id).sort();
    const start = world.clock.now();
    const write = async (
      days: number,
      ...line: Parameters<typeof audit.write> extends [unknown, ...infer L] ? L : never
    ) => {
      world.clock.set(start + days * DAY);
      await audit.write(base.db, ...line);
    };
    await write(10, { staff: one }, 'config', undefined, { version: 1 });
    await write(20, { staff: boss.id }, 'staff.change', two, { role: 'viewer' });
    await write(30, { staff: boss.id }, 'grant.approve', 'somebody', { requestedBy: three });

    const everybody = await people();
    expect(everybody).toHaveLength(5);
    const at = async (days: number) => {
      world.clock.set(start + days * DAY);
      const detail = await removeOld(base);
      return { detail, gone: everybody.filter((id) => !left.includes(id)) };
    };
    let left = everybody;
    const after = async (days: number) => {
      const { detail } = await at(days);
      left = await people();
      return { detail, gone: everybody.filter((id) => !left.includes(id)), lines: await count('audit') };
    };
    const lines = await count('audit');
    expect(await after(730)).toMatchObject({ gone: [], lines });
    expect(await after(731)).toMatchObject({ gone: [], lines: 3 });
    expect((await after(740)).gone).toEqual([]);
    expect(await after(741)).toMatchObject({ gone: [one], lines: 2 });
    expect(await after(751)).toMatchObject({ gone: [one, two].sort(), lines: 1 });
    expect(await after(761)).toMatchObject({ gone: [one, two, three].sort(), lines: 0 });
    // whoever still works here stays, with or without a line, and the log is closed again
    expect(left).toContain(boss.id);
    expect(await world.db.query('SELECT 1 FROM staff')).toHaveLength(2);
    expect(email).toContain('editor');
    await audit.write(base.db, { staff: boss.id }, 'config');
    await expect(world.db.query('DELETE FROM audit')).rejects.toThrow('append-only');
  });
});

describe('the numbers of the day', () => {
  it('add up everybody, once, and forget nobody who synchronised late', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    await world.parent();
    const starter = { type: 'starter.choose', speciesId: world.services.live.content.starters[0]! } as const;
    world.clock.advance(15 * MINUTE);
    const walk = (meters: number) => ({ type: 'walk', meters, ms: 5 * MINUTE, mode: 'steps', ring: 0 }) as const;
    await kid.play(starter, { type: 'outing.start', together: true }, walk(300));
    await parent.play(starter, { type: 'outing.start', together: true }, walk(200));
    await buy(world, parent, pass(world).id);
    for (let i = 0; i < 2; i++) await rollUpMetrics(world.services.base);
    const day = async () =>
      (
        await world.db.query(
          "SELECT active_players, active_families, together_families, new_families, meters, revenue_cents FROM metrics_days WHERE day = '2027-03-10'",
        )
      )[0];
    expect(await day()).toEqual({
      active_players: 2,
      active_families: 1,
      together_families: 1,
      new_families: 2,
      meters: 500,
      revenue_cents: pass(world).cents,
    });
    // two days later a phone comes back from a walk without network
    const { rev } = await kid.ok('GET /v1/player');
    const later = kid.queue([walk(100)], world.clock.now() + 5 * MINUTE);
    world.clock.advance(2 * DAY);
    await kid.sync(rev, later);
    await rollUpMetrics(world.services.base);
    expect(await day()).toMatchObject({ active_players: 2, meters: 600 });
  });
});

describe('a new data key', () => {
  it('reaches every sealed column', async () => {
    const parent = await buyer(world);
    await buy(world, parent, pass(world).id);
    // with an app, and with another one that waits for its first code
    await (await colleague(world, 'owner')).phone.ok('POST /admin/api/otp/setup');
    const { base, sealedColumns } = world.services;
    const old = base.config.keys.data;
    const fresh = `new:${Buffer.alloc(32, 'n').toString('base64')}`;
    const both = parseKeyRing(`${fresh},${old.newest.id}:${old.newest.key.toString('base64')}`);
    const vault = new Vault(both);
    expect(await sealAgain({ ...base, vault }, sealedColumns)).toMatch(
      /^[1-9]\d* rows sealed with the new key, 0 left$/,
    );
    expect(await sealAgain({ ...base, vault }, sealedColumns)).toMatch(/^0 rows/);
    // a server without the old key can read all of it
    const only = new Vault(parseKeyRing(fresh));
    for (const { table, id, column, context } of sealedColumns) {
      const rows = await world.db.query<{ id: string; sealed: string }>(
        `SELECT ${id} AS id, ${column} AS sealed FROM ${table} WHERE ${column} IS NOT NULL`,
      );
      for (const row of rows) expect(() => only.open(row.sealed, context(row.id)), table).not.toThrow();
      if (table.startsWith('staff')) expect(rows, `${table}.${column}`).toHaveLength(1);
    }
  });
});

describe('the mail queue', () => {
  it('tries again when the mail server is down, and gives up after half a day', async () => {
    const { base } = world.services;
    const sent: Mail[] = [];
    let down = true;
    const outbox = new Outbox(base, {
      async send(mail) {
        if (down)
          throw Object.assign(new Error('connect ECONNREFUSED to somebody@example.com'), { code: 'ECONNREFUSED' });
        sent.push(mail);
      },
    });
    const mail: Mail = { to: 'somebody@example.com', subject: 'Hello', text: 'A walk?', html: '<p>A walk?</p>' };
    await base.db.tx((t) => outbox.add(t, mail));
    await outbox.idle();
    expect(await count('mails')).toBe(1);
    // the address is not readable in the database, nor in the log
    expect(JSON.stringify(await world.db.query('SELECT * FROM mails'))).not.toContain('somebody');
    expect(world.log.join('')).not.toContain('somebody@example.com');
    down = false;
    await outbox.flush();
    expect(sent).toEqual([]);
    world.clock.advance(MINUTE);
    await outbox.flush();
    expect(sent).toEqual([mail]);
    expect(await count('mails')).toBe(0);

    down = true;
    await base.db.tx((t) => outbox.add(t, mail));
    for (let i = 0; i < 12; i++) {
      await outbox.flush();
      world.clock.advance(12 * HOUR);
    }
    expect(await count('mails')).toBe(0);
    expect(sent).toHaveLength(1);
  });

  it('sends nothing for a transaction that failed', async () => {
    const { base, outbox } = world.services;
    await expect(
      base.db.tx(async (t) => {
        await outbox.add(t, { to: 'a@example.com', subject: 'x', text: 'x', html: 'x' });
        throw new Error('no');
      }),
    ).rejects.toThrow('no');
    await world.settled();
    expect(world.mails).toEqual([]);
  });
});
