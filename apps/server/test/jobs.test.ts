/** Work in the background: one process at a time, and nothing is lost when something breaks. */
import type { Command, PlayerState } from '@game/core';
import { BALANCE, DAY, HOUR, MINUTE } from '@game/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/adapters.ts';
import { removeExpired, removeOld } from '../src/jobs/cleaning.ts';
import { sealAgain } from '../src/jobs/keys.ts';
import { rollUpMetrics, rollUpOldDays } from '../src/jobs/metrics.ts';
import { forgetOldHours } from '../src/jobs/old-hours.ts';
import { lookForRobots } from '../src/jobs/risk.ts';
import { JobRunner } from '../src/jobs/runner.ts';
import { addDays, noonOf, utcDay } from '../src/lib/clock.ts';
import { parseKeyRing, Vault } from '../src/lib/crypto.ts';
import { compareLedger } from '../src/services/ledger.ts';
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

  it('shows a job that takes the server down with it: it always begins in time, and never comes to its end', async () => {
    let isDeadly = false;
    const afterRestart = (): JobRunner => {
      const runner = new JobRunner(world.services.base);
      const run = (): Promise<string> => (isDeadly ? new Promise(() => undefined) : Promise.resolve('all done'));
      runner.add({ name: 'heavy', everyMs: MINUTE, run });
      return runner;
    };
    const well = () => ({ name: 'heavy', ok: true, lastRun: world.clock.now(), detail: 'all done' });
    let server = afterRestart();
    await server.runDue();
    expect(await server.status()).toEqual([well()]);
    isDeadly = true;
    world.clock.advance(MINUTE);
    void server.runDue();
    // whoever is at work has not failed
    await expect.poll(() => server.status()).toEqual([well()]);
    for (let i = 0; i < 3; i++) {
      server = afterRestart();
      world.clock.advance(10 * MINUTE);
      void server.runDue();
      const lastRun = world.clock.now();
      const cutOff = { name: 'heavy', ok: false, lastRun, detail: 'Was cut off in the middle of its last run' };
      await expect.poll(() => server.status()).toEqual([cutOff]);
    }
    isDeadly = false;
    server = afterRestart();
    world.clock.advance(10 * MINUTE);
    await server.runDue();
    expect(await server.status()).toEqual([well()]);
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
        'old hours',
        'old orders',
        'orders',
        'refunds',
        'second letters',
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
    await parent.invite();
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

  it('keeps the sums of everybody, but not what a few families did whom somebody may know', async () => {
    const { base } = world.services;
    const today = utcDay(world.clock.now());
    const few = BALANCE.limits.smallGroup - 1;
    const columns = await world.db.query<{ name: string }>(
      `SELECT column_name AS name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'metrics_days' AND data_type IN ('integer', 'bigint')`,
    );
    const names = columns.map(({ name }) => name).filter((name) => name !== 'active_families');
    /** Everything that can be counted about a day is 7, also what somebody adds to this table tomorrow. */
    const everything = (families: number, stays: (name: string) => boolean = () => true) => ({
      active_families: families,
      ...Object.fromEntries(names.map((name) => [name, stays(name) ? 7 : 0])),
      species: stays('species') ? { fortling: 7 } : {},
    });
    const days = { old: addDays(today, -91), full: addDays(today, -92), late: addDays(today, -90) };
    for (const [day, families] of [
      [days.old, few],
      [days.full, few + 1],
      [days.late, few],
    ] as const)
      await world.db.query(
        `INSERT INTO metrics_days (day, active_families, ${names.join(', ')}, species)
         VALUES ($1, $2, ${names.map(() => 7).join(', ')}, '{"fortling": 7}')`,
        [day, families],
      );
    const kept = async (day: string) => {
      const [row] = await world.db.query<Record<string, unknown>>('SELECT * FROM metrics_days WHERE day = $1', [day]);
      const { day: _, ...rest } = row!;
      return rest;
    };
    // a week is over when nobody can bring anything any more for its first day
    const weeks = [
      { began: addDays(today, -98), week: 2, walked: few },
      { began: addDays(today, -98), week: 1, walked: few + 1 },
      { began: addDays(today, -97), week: 2, walked: few },
      { began: addDays(today, -98), week: 3, walked: few },
    ];
    for (const { began, week, walked } of weeks)
      await world.db.query(
        'INSERT INTO metrics_weeks (began, week, families, walked, meters, updated_at) VALUES ($1, $2, 20, $3, 700, 7)',
        [began, week, walked],
      );

    const said = await removeOld(base);
    expect(said).toContain('1 days and 1 weeks of a few families');
    const whoWasThere = ['active_players', 'new_families', 'revenue_cents', 'updated_at'];
    expect(await kept(days.old)).toEqual(everything(few, (name) => whoWasThere.includes(name)));
    expect(await kept(days.full)).toEqual(everything(few + 1));
    expect(await kept(days.late)).toEqual(everything(few));
    expect(await world.db.query('SELECT began, week, walked, meters FROM metrics_weeks')).toEqual(
      expect.arrayContaining(weeks.map((one, i) => ({ ...one, meters: i === 0 ? 0 : 700 }))),
    );
    // a second night finds nothing to do
    expect(await removeOld(base)).toContain('0 days and 0 weeks of a few families');
  });

  describe('forgets after 90 days at what hour something came in or went out', () => {
    const bookings = () => world.db.query<{ at: number }>('SELECT * FROM ledger ORDER BY id');
    const atNoon = (at: number) => at % DAY === DAY / 2;
    const starter = () => ({ type: 'starter.choose', speciesId: world.services.live.content.starters[0]! }) as const;

    it('and nothing else of it', async () => {
      const { base, players } = world.services;
      const kid = await world.kid(await world.parent());
      world.clock.advance(37 * MINUTE);
      await kid.play(starter());
      const exact = await bookings();
      expect(exact.length).toBeGreaterThan(0);
      expect(exact.some(({ at }) => atNoon(at))).toBe(false);
      const differences = async () => compareLedger(base.db, kid.id, (await players.read(base.db, kid.id)).state);
      expect(await differences()).toEqual([]);

      world.clock.advance(89 * DAY);
      expect(await removeOld(base)).toContain(', 0 bookings without their hour');
      expect(await bookings()).toEqual(exact);
      world.clock.advance(2 * DAY);
      expect(await removeOld(base)).toContain(`, ${exact.length} bookings without their hour`);
      const rounded = exact.map((row) => ({ ...row, at: noonOf(row.at) }));
      expect(await bookings()).toEqual(rounded);
      expect(await differences()).toEqual([]);
      // a second night finds nothing to do
      expect(await removeOld(base)).toContain(', 0 bookings without their hour');
      expect(await bookings()).toEqual(rounded);
    });

    it('however many there are', async () => {
      const { id } = await world.parent();
      const { length: first } = await bookings();
      const days = 12;
      // a row every 80 seconds: one of each day is at noon by itself
      const many = days * 1_080;
      await world.db.query(
        `INSERT INTO ledger (player_id, at, currency, delta, reason)
         SELECT $1, $2::BIGINT + n * 80000, 'buttons', 1, 'test' FROM generate_series(0, $3::INTEGER - 1) AS n`,
        [id, Date.UTC(2027, 2, 11), many],
      );
      world.clock.advance((days + 91) * DAY);
      expect(await removeOld(world.services.base)).toContain(`, ${first + many - days} bookings without their hour`);
      expect((await bookings()).every(({ at }) => atNoon(at))).toBe(true);
    });

    // the embedded database has one connection: there nobody ever holds anything while the job runs
    it.runIf(process.env.TEST_DATABASE_URL)('and leaves out what an erasure holds in this moment', async () => {
      const { base } = world.services;
      const [goes, stays] = [await world.kid(await world.parent()), await world.kid(await world.parent())];
      for (const kid of [goes, stays]) await kid.play(starter());
      world.clock.advance(91 * DAY);
      const exact = async () => {
        const rows = await world.db.query<{ player_id: string; at: number }>('SELECT player_id, at FROM ledger');
        return new Set(rows.filter(({ at }) => !atNoon(at)).map((row) => row.player_id));
      };
      expect(await exact()).toContain(stays.id);
      let [held, done] = [(): void => {}, (): void => {}];
      const isHeld = new Promise<void>((resolve) => {
        held = resolve;
      });
      const isDone = new Promise<void>((resolve) => {
        done = resolve;
      });
      const holding = world.db.tx(async (t) => {
        await t.query('SELECT 1 FROM ledger WHERE player_id = $1 FOR UPDATE', [goes.id]);
        held();
        await isDone;
      });
      await isHeld;
      await removeOld(base);
      expect(await exact()).toEqual(new Set([goes.id]));
      done();
      await holding;
      await removeOld(base);
      expect(await exact()).toEqual(new Set());
    });
  });

  describe('forgets the hours of whoever stays away', () => {
    const forget = () => forgetOldHours(world.services.base, world.services.players);
    interface Saved {
      rev: number;
      last_day: string;
      state: PlayerState;
    }
    const saved = async ({ id }: { id: string }): Promise<Saved> =>
      (await world.db.query<Saved>('SELECT rev, last_day, state FROM players WHERE id = $1', [id]))[0]!;
    const atNoon = (at: number) => at % DAY === DAY / 2;
    const dates = ({ state }: Saved) => [
      state.createdAt,
      state.flags['starter']!,
      state.flags['ui:album']!,
      ...Object.values(state.creatures).map(({ metAt }) => metAt),
      ...Object.values(state.album).map(({ firstAt }) => firstAt!),
    ];
    const morning = (): Command[] => [
      { type: 'starter.choose', speciesId: world.services.live.content.starters[0]! },
      { type: 'flag', key: 'ui:album', value: world.clock.now() },
      { type: 'outing.start', together: true },
      { type: 'tick', activeMs: MINUTE },
    ];
    /** What the map remembers of somebody who was met there. */
    const met = ({ id }: { id: string }) =>
      world.db.query(`UPDATE players SET state = jsonb_set(state, '{claims}', $2) WHERE id = $1`, [
        id,
        JSON.stringify({ 's:7:1001': world.clock.now() + HOUR }),
      ]);

    it('after three months, and what the map remembers the day after', async () => {
      const parent = await world.parent();
      const kid = await world.kid(parent);
      world.clock.advance(5 * MINUTE);
      await kid.play(...morning());
      await met(kid);
      const first = await saved(kid);
      expect(dates(first).some(atNoon)).toBe(false);
      expect(await forget()).toBe('0 saved games without their old hours');

      world.clock.advance(2 * DAY);
      expect(await forget()).toBe('1 saved games without their old hours');
      const later = await saved(kid);
      expect(later).toEqual({ ...first, rev: first.rev + 1, state: { ...first.state, claims: {} } });

      // the game of the parent is as old, although this grown-up looks in every month
      for (const days of [29, 29, 29]) {
        world.clock.advance(days * DAY);
        await parent.ok('GET /v1/player');
      }
      expect(await forget()).toBe('0 saved games without their old hours');
      world.clock.advance(2 * DAY);
      await parent.ok('GET /v1/player');
      expect((await saved(parent)).last_day).toBe(utcDay(world.clock.now()));
      expect(await forget()).toBe('2 saved games without their old hours');
      const old = await saved(kid);
      expect(dates(old)).toEqual(dates(first).map(noonOf));
      expect(old.state.day).toMatchObject({ dayKey: first.state.day.dayKey, activeMs: 0, outings: 0, uses: {} });
      // nobody has seen this child since then
      expect(old).toMatchObject({ rev: later.rev + 1, last_day: first.last_day });
      expect(await forget()).toBe('0 saved games without their old hours');

      // and the next visit finds everything that was there
      const { state } = await kid.play({ type: 'tick', activeMs: 0 });
      expect(state.creatures).toEqual(old.state.creatures);
      expect(state.outing).toBeNull();
    });

    it('and leaves whoever plays in peace', async () => {
      const kid = await world.kid(await world.parent());
      await kid.play(...morning());
      world.clock.advance(100 * DAY);
      await kid.play({ type: 'tick', activeMs: 0 });
      await met(kid);
      const before = await saved(kid);
      world.clock.advance(DAY);
      await forget();
      expect(await saved(kid)).toEqual(before);
    });

    it('however many there are, also from an older version of the game', async () => {
      const kid = await world.kid(await world.parent());
      await kid.play(...morning());
      await world.db.query(
        `INSERT INTO players (id, family_id, role, friend_code, state, guard, live_version, created_at, last_day)
         SELECT gen_random_uuid(), family_id, role, 'TEST' || n, jsonb_set(state, '{schema}', to_jsonb(n % 2 + 1)), guard,
                live_version, created_at, last_day
           FROM players, generate_series(1, 130) AS n WHERE id = $1`,
        [kid.id],
      );
      world.clock.advance(91 * DAY);
      // with the parent
      expect(await forget()).toBe('132 saved games without their old hours');
      expect(await forget()).toBe('0 saved games without their old hours');
      const all = await world.db.query<Saved>("SELECT rev, last_day, state FROM players WHERE role = 'kid'");
      expect(all.flatMap(dates).every(atNoon)).toBe(true);
    });
  });

  it('ends the sessions of the console', async () => {
    await colleague(world, 'viewer');
    world.clock.advance(8 * HOUR - 1);
    await removeExpired(world.services.base);
    expect(await count('staff_sessions')).toBe(1);
    world.clock.advance(1);
    await removeExpired(world.services.base);
    expect(await count('staff_sessions')).toBe(0);
  });

  it('forgets what colleagues did after 24 months, and who has left with the last line about them', async () => {
    const { audit, base } = world.services;
    const boss = await colleague(world, 'owner');
    const did = await invited(world, 'viewer');
    const changed = await invited(world, 'viewer');
    const asked = await invited(world, 'viewer');
    await world.db.query("UPDATE staff SET disabled = TRUE WHERE role = 'viewer'");
    const start = world.clock.now();
    const onDay = (day: number) => world.clock.set(start + day * DAY);
    onDay(10);
    await audit.write(base.db, { staff: did.id }, 'config');
    onDay(20);
    await audit.write(base.db, { staff: boss.id }, 'staff.change', changed.id, { role: 'viewer' });
    onDay(30);
    await audit.write(base.db, { staff: boss.id }, 'grant.approve', 'somebody', { requestedBy: asked.id });

    const names = new Map(Object.entries({ boss, did, changed, asked }).map(([name, { id }]) => [id, name]));
    const left = async (day: number) => {
      onDay(day);
      await removeOld(base);
      const people = await world.db.query<{ id: string }>('SELECT id FROM staff');
      return { lines: await count('audit'), people: people.map(({ id }) => names.get(id)).sort() };
    };
    const lines = await count('audit');
    expect(await left(730)).toEqual({ lines, people: ['asked', 'boss', 'changed', 'did'] });
    expect(await left(740)).toEqual({ lines: 3, people: ['asked', 'boss', 'changed', 'did'] });
    expect(await left(741)).toEqual({ lines: 2, people: ['asked', 'boss', 'changed'] });
    expect(await left(751)).toEqual({ lines: 1, people: ['asked', 'boss'] });
    // whoever still works here stays without any line
    expect(await left(761)).toEqual({ lines: 0, people: ['boss'] });
    // and the log is closed again
    await audit.write(base.db, { staff: boss.id }, 'config');
    await expect(world.db.query('DELETE FROM audit')).rejects.toThrow('append-only');
  });
});

describe('the nightly look for robots', () => {
  const look = () => lookForRobots(world.services.base);
  const signs = () =>
    world.db.query<{ player_id: string; rule: string; points: number; detail: string }>(
      'SELECT player_id, rule, points, detail FROM signals ORDER BY id',
    );
  /** `ago`: 0 is today. */
  const played = ({ id }: { id: string }, ago: number, hours: number) =>
    world.db.query(
      `INSERT INTO player_days (player_id, day, active_ms) VALUES ($1, $2, $3)
       ON CONFLICT (player_id, day) DO UPDATE SET active_ms = EXCLUDED.active_ms`,
      [id, addDays(utcDay(world.clock.now()), -ago), hours * HOUR],
    );

  it('writes down a day of 20 hours once, also when the phone brings it late or it still grows', async () => {
    const [long, short] = [await world.parent(), await world.parent()];
    await played(long, 1, 20);
    await played(short, 1, 20 - 1 / 3_600);
    await look();
    const day = addDays(utcDay(world.clock.now()), -1);
    expect(await signs()).toEqual([{ player_id: long.id, rule: 'awake', points: 15, detail: day }]);
    await played(long, 1, 23);
    await look();
    expect(await signs()).toHaveLength(1);
    // without a network for a week: seven days later it is seen, eight days later nobody asks any more
    await played(short, 7, 21);
    await played(long, 8, 21);
    await look();
    expect((await signs()).slice(1).map((s) => s.player_id)).toEqual([short.id]);
  });

  it('brings nobody into the queue for one day, but for three, and never again for a day that was harmless', async () => {
    const parent = await world.parent();
    const mia = await colleague(world, 'support');
    const queue = async () => (await mia.phone.ok('GET /admin/api/risk')).map((r) => r.risk);
    await played(parent, 1, 22);
    await played(parent, 2, 22);
    await look();
    expect(await queue()).toEqual([]);
    await played(parent, 3, 22);
    await look();
    expect(await queue()).toEqual([45]);
    const body = { decision: 'clear', note: 'The phone lay on a table' } as const;
    await mia.phone.ok('POST /admin/api/risk/:id', { params: { id: parent.id }, body });
    world.clock.advance(1);
    await look();
    expect(await queue()).toEqual([]);
    expect(await signs()).toHaveLength(3);
    // nobody was paused by it
    expect((await parent.call('GET /v1/player')).status).toBe(200);
  });

  it('writes down a phone of four families once a month, only for grown-ups', async () => {
    const people = [await world.parent(), await world.parent(), await world.parent(), await world.parent()];
    const kid = await world.kid(people[0]!);
    const moveTo = (id: string) =>
      world.db.query('UPDATE sessions SET device_id = $2 WHERE player_id = $1', [id, people[0]!.deviceId]);
    for (const { id } of [...people.slice(0, 3), kid]) await moveTo(id);
    await look();
    expect(await signs()).toEqual([]);
    await moveTo(people[3]!.id);
    await look();
    await look();
    const found = await signs();
    expect(new Set(found.map((s) => s.player_id))).toEqual(new Set(people.map((p) => p.id)));
    expect(found).toHaveLength(4);
    expect(found[0]).toMatchObject({ rule: 'phones', points: 10, detail: '4 families' });
    world.clock.advance(29 * DAY);
    await look();
    expect(await signs()).toHaveLength(4);
    world.clock.advance(DAY);
    await look();
    expect(await signs()).toHaveLength(8);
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

  it('look back once a day at everything that can still change: a long holiday, and money that a store has paid back', async () => {
    const { base } = world.services;
    const parent = await buyer(world);
    const starter = { type: 'starter.choose', speciesId: world.services.live.content.starters[0]! } as const;
    const walk = (meters: number) => ({ type: 'walk', meters, ms: 5 * MINUTE, mode: 'steps', ring: 0 }) as const;
    world.clock.advance(15 * MINUTE);
    await parent.play(starter, { type: 'outing.start', together: false }, walk(200));
    const { id } = await buy(world, parent, pass(world).id);
    await rollUpMetrics(base);
    const day = async () =>
      (await world.db.query("SELECT meters, revenue_cents FROM metrics_days WHERE day = '2027-03-10'"))[0];
    const { cents } = pass(world);
    expect(await day()).toEqual({ meters: 200, revenue_cents: cents });
    // others were out as well: of one family alone we do not keep for ever what it did
    await world.db.query('UPDATE metrics_days SET active_families = $1', [BALANCE.limits.smallGroup]);

    const { rev } = await parent.ok('GET /v1/player');
    const later = parent.queue([walk(100)], world.clock.now() + 5 * MINUTE);
    world.clock.advance(60 * DAY);
    expect((await parent.sync(rev, later)).body.results).toMatchObject([{ ok: true }]);
    await world.db.query("UPDATE orders SET status = 'refunded' WHERE id = $1", [id]);
    await rollUpMetrics(base);
    expect(await day()).toEqual({ meters: 200, revenue_cents: cents });
    await rollUpOldDays(base);
    expect(await day()).toEqual({ meters: 300, revenue_cents: 0 });
    // the sums stay for ever, also when nobody can count again what they are made of
    world.clock.advance(31 * DAY);
    await removeOld(base);
    expect(await count('player_days')).toBe(0);
    await rollUpOldDays(base);
    expect(await day()).toEqual({ meters: 300, revenue_cents: 0 });
  });
});

describe('a new data key', () => {
  it('reaches every sealed column', async () => {
    const parent = await buyer(world);
    await buy(world, parent, pass(world).id);
    // with an app, and with another one that waits for its first code
    await (await colleague(world, 'owner')).phone.ok('POST /admin/api/otp/setup');
    const { base, sealedColumns } = world.services;
    // asked of the database: a column that is missing in the list would not miss itself
    const columns = await world.db.query<{ name: string }>(
      `SELECT table_name || '.' || column_name AS name FROM information_schema.columns
       WHERE table_schema = current_schema() AND column_name ~ '(_enc|^sealed)$'`,
    );
    const listed = sealedColumns.map(({ table, column }) => `${table}.${column}`);
    expect(listed.sort()).toEqual(columns.map(({ name }) => name).sort());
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
    expect(await outbox.waiting()).toEqual({ count: 0 });

    down = true;
    const since = world.clock.now();
    await base.db.tx((t) => outbox.add(t, mail));
    await outbox.idle();
    // the first time says nothing yet
    expect(await outbox.waiting()).toEqual({ count: 0 });
    world.clock.advance(MINUTE);
    await outbox.flush();
    expect(await outbox.waiting()).toEqual({ count: 1, since });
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
