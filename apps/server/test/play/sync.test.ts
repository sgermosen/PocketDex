/** The ordinary life of a queue: commands arrive once, twice, late, from two phones, or after a change of the game. */
import { randomUUID } from 'node:crypto';
import type { Command } from '@game/core';
import { BALANCE, DAY, DEFAULT_LIVE, dayKey, execute, HOUR, MAX_SLOTS, MINUTE, spawnWindow, wildAt } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compareLedger } from '../../src/services/ledger.ts';
import { forgetOldCommands } from '../../src/services/sync.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const starter = (): Command => ({ type: 'starter.choose', speciesId: world.services.live.content.starters[0]! });
const walk = (meters: number, ms = 10 * MINUTE): Command => ({ type: 'walk', meters, ms, mode: 'steps', ring: 0 });
const load = (phone: Phone) => phone.ok('GET /v1/player');

describe('GET /v1/player', () => {
  it('gives a new player with the seeds of the days around today, the same for the whole family', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const stranger = await world.parent();
    const [a, b, c] = await Promise.all([load(parent), load(kid), load(stranger)]);
    const days = Object.keys(a.state.seeds).sort();
    // yesterday for a phone in another time zone, and more than a week ahead for a holiday without network
    expect([days[0], days.at(-1)]).toEqual(['2027-03-09', '2027-03-19']);
    expect(days).toHaveLength(BALANCE.limits.seedDays);
    expect(b.state.seeds).toEqual(a.state.seeds);
    expect(Object.values(c.state.seeds)).not.toEqual(Object.values(a.state.seeds));
    expect(a).toMatchObject({ state: { id: parent.id, guest: false }, live: DEFAULT_LIVE });
    expect(b.state.profile.ageBand).toBe('kid');
    // looking does not change anything
    expect(await load(parent)).toEqual(a);
  });
});

describe('POST /v1/player/sync', () => {
  it('runs the commands and stays silent as long as the phone is right', async () => {
    const phone = await world.parent();
    const before = await load(phone);
    world.clock.advance(12 * MINUTE);
    const commands = phone.queue([
      starter(),
      { type: 'outing.start', together: true },
      walk(500),
      { type: 'tick', activeMs: MINUTE },
    ]);
    const { body } = await phone.sync(before.rev, commands);
    expect(body).toEqual({
      rev: before.rev + 1,
      results: commands.map(({ id }) => ({ id, ok: true })),
      liveVersion: world.services.live.version,
    });
    const after = await load(phone);
    expect(after.rev).toBe(body.rev);
    expect(after.state.stats).toMatchObject({ meters: 500, stepMeters: 500, together: 1 });

    let mine = before.state;
    for (const { cmd, at, tz } of commands) {
      const result = execute(mine, cmd, { now: at, tz, content: world.services.live.content, parent: true });
      if (result.ok) mine = result.state;
    }
    expect(after.state).toEqual(mine);
    expect(await compareLedger(world.db, phone.id, after.state)).toEqual([]);
  });

  it('counts every command once, however often it arrives', async () => {
    const phone = await world.parent();
    world.clock.advance(12 * MINUTE);
    const { rev } = await load(phone);
    const commands = phone.queue([
      { type: 'outing.start', together: false },
      walk(300),
      { type: 'outing.start', together: false },
    ]);
    const first = await phone.sync(rev, commands);
    expect(first.body.results.map((r) => r.error)).toEqual([undefined, undefined, 'busy']);
    // the reply was lost in a tunnel
    const second = await phone.sync(rev, commands);
    expect(second.body.results).toEqual(first.body.results);
    expect(second.body.rev).toBe(first.body.rev);
    expect(second.body.state?.stats.meters).toBe(300);
    // an old command among new ones, and the same one twice in one request
    const more = phone.queue([walk(50, MINUTE)]);
    const third = await phone.sync(second.body.rev, [commands[1]!, ...more, ...more]);
    expect(third.body.results.map((r) => r.ok)).toEqual([true, true, true]);
    expect((await load(phone)).state.stats.meters).toBe(350);
  });

  it('is safe when the same queue arrives many times at once', async () => {
    const phone = await world.parent();
    world.clock.advance(12 * MINUTE);
    const { rev } = await load(phone);
    const commands = phone.queue([{ type: 'outing.start', together: false }, walk(300)]);
    const answers = await Promise.all(Array.from({ length: 12 }, () => phone.sync(rev, commands)));
    expect(answers.every((a) => a.status === 200 && a.body.results.every((r) => r.ok))).toBe(true);
    expect(await load(phone)).toMatchObject({ rev: rev + 1, state: { stats: { meters: 300 } } });
  });

  it('brings two phones of one grown-up together', async () => {
    const first = await world.parent();
    const second = world.phone();
    second.session = await second.ok('POST /v1/auth/login', {
      body: { email: first.email, password: first.password, deviceId: second.deviceId, work: await second.work() },
    });
    world.clock.advance(12 * MINUTE);
    const { rev } = await load(first);
    await first.sync(rev, first.queue([{ type: 'outing.start', together: false }, walk(300, 5 * MINUTE)]));
    const { body } = await second.sync(rev, second.queue([walk(200, 5 * MINUTE)]));
    expect(body).toMatchObject({ rev: rev + 2, results: [{ ok: true }], state: { stats: { meters: 500 } } });
    // the first phone finds out with its next request, even without commands
    expect((await first.sync(rev + 1, [])).body).toMatchObject({
      rev: rev + 2,
      results: [],
      state: { stats: { meters: 500 } },
    });
    expect((await first.sync(rev + 2, [])).body).toEqual({
      rev: rev + 2,
      results: [],
      liveVersion: world.services.live.version,
    });
  });

  it('sends the state back when a rule says no, and goes on with the next command', async () => {
    const phone = await world.parent();
    const { rev } = await load(phone);
    const { body } = await phone.sync(rev, phone.queue([{ type: 'shop.buy', offer: 'nothing' }, starter(), starter()]));
    expect(body.results.map((r) => r.error)).toEqual(['notFound', undefined, 'alreadyClaimed']);
    expect(body.state?.buddy).toBeTruthy();
    expect(body.state).toEqual((await load(phone)).state);
  });

  it('knows a queue of several days and issues the seeds of the days that follow', async () => {
    const phone = await world.kid(await world.parent());
    const { rev, state } = await load(phone);
    const start = world.clock.now();
    // four days without network: the phone plays with the seeds it has
    const commands = [0, 1, 2, 3, 4].flatMap((day) =>
      phone.queue([{ type: 'tick', activeMs: 0 }], start + day * 24 * HOUR),
    );
    world.clock.advance(4 * 24 * HOUR + MINUTE);
    const { body } = await phone.sync(rev, commands);
    expect(body.results.every((r) => r.ok)).toBe(true);
    const seeds = body.state!.seeds;
    const last = dayKey({ now: world.clock.now() + (BALANCE.limits.seedDays - 2) * DAY, tz: 0 });
    expect(Object.keys(seeds).sort().at(-1)).toBe(last);
    // seeds that were given out once stay the same for ever
    const [day] = Object.keys(state.seeds).sort().slice(-1);
    const [stored] = await world.db.query<{ seed: number }>(
      'SELECT seed FROM family_seeds s JOIN players p USING (family_id) WHERE p.id = $1 AND s.day = $2',
      [phone.id, day],
    );
    expect(stored!.seed).toBe(state.seeds[day!]);
  });

  it('still knows who was out there on the days without network when the phone comes back', async () => {
    const phone = await world.parent();
    const { rev, state } = await phone.play(starter());
    const { content } = world.services.live;
    const start = world.clock.now();
    // the phone got the seeds of the next two days, so somebody is waiting there as well
    const met: string[] = [];
    const commands = [1, 2].flatMap((day) => {
      const at = start + day * 24 * HOUR;
      const window = spawnWindow(at);
      const cells = Array.from({ length: MAX_SLOTS }, (_, slot) => wildAt(content, state, 0, slot, window, 0));
      const spawn = cells.find((x) => x && content.speciesById.get(x.speciesId)!.rarity === 'common')!;
      met.push(spawn.speciesId);
      return phone.queue(
        [
          { type: 'outing.start', together: true },
          { type: 'purify.start', from: { kind: 'wild', slot: spawn.slot, window, ring: 0 }, mode: 'steps' },
          { type: 'purify.leave' },
          { type: 'outing.end' },
        ],
        at,
      );
    });
    world.clock.advance(6 * 24 * HOUR);
    // the app says hello before it sends what has waited, and a part of the queue may still wait after the reply
    const hello = await phone.sync(rev, []);
    for (const { at } of commands) expect(hello.body.state!.seeds).toHaveProperty([dayKey({ now: at, tz: 0 })]);
    const { body } = await phone.sync(0, commands);
    expect(body.results).toEqual(commands.map(({ id }) => ({ id, ok: true })));
    for (const id of met) expect(body.state!.album[id]?.seen).toBeGreaterThan(0);
  });

  it('takes in three weeks without network from the first day to the last', async () => {
    const phone = await world.kid(await world.parent());
    const { rev, state } = await phone.play(starter());
    const { content } = world.services.live;
    const start = world.clock.now() + HOUR;
    const known = Object.keys(state.seeds);
    let mine = state;
    const wild: string[] = [];
    const commands = Array.from({ length: 21 }, (_, day) => {
      const at = start + day * DAY;
      const window = spawnWindow(at);
      const somebody = known.includes(dayKey({ now: at, tz: 0 }))
        ? Array.from({ length: MAX_SLOTS }, (_, slot) => wildAt(content, mine, 0, slot, window, 0)).find(
            (x) => x && content.speciesById.get(x.speciesId)!.rarity === 'common',
          )
        : undefined;
      const meet = (slot: number): Command[] => [
        { type: 'purify.start', from: { kind: 'wild', slot, window, ring: 0 }, mode: 'steps' },
        { type: 'purify.leave' },
      ];
      if (somebody) wild.push(somebody.speciesId);
      const queue = [
        ...phone.queue([{ type: 'outing.start', together: true }, ...(somebody ? meet(somebody.slot) : [])], at),
        // twice in the same millisecond, as a phone in a hurry does it
        ...phone.queue([walk(300, 5 * MINUTE), walk(300, 5 * MINUTE), { type: 'outing.end' }], at + 10 * MINUTE),
      ];
      for (const { cmd, at: now, tz } of queue) {
        const result = execute(mine, cmd, { now, tz, content });
        if (!result.ok) throw new Error(`${cmd.type}: ${result.message}`);
        mine = result.state;
      }
      return queue;
    }).flat();
    // the map was full of life for more than a week
    expect(wild.length).toBeGreaterThan(7);

    world.clock.advance(21 * DAY);
    // the app says hello first, and the queue is longer than one letter: the second one leaves two days later
    await phone.sync(rev, []);
    const half = commands.slice(0, 50);
    expect((await phone.sync(0, half)).body.results).toEqual(half.map(({ id }) => ({ id, ok: true })));
    world.clock.advance(2 * DAY);
    const rest = commands.slice(50);
    const { body } = await phone.sync(0, rest);
    expect(body.results).toEqual(rest.map(({ id }) => ({ id, ok: true })));
    expect(body.state).toMatchObject({ stats: { meters: 21 * 600, outings: 21 }, trail: { outings: 21 } });
    expect(JSON.parse(JSON.stringify({ ...body.state, seeds: 0 }))).toEqual(
      JSON.parse(JSON.stringify({ ...mine, seeds: 0, seq: body.state!.seq, updatedAt: body.state!.updatedAt })),
    );
    expect(await world.db.query('SELECT rule FROM signals WHERE player_id = $1', [phone.id])).toEqual([]);

    // The answer to the second letter was lost, and the phone lay in a drawer until nobody remembers what was in it.
    // What it says now could have been played before, so it does not count again; what is new does
    world.clock.advance(12 * DAY);
    await forgetOldCommands(world.db, world.clock.now());
    const fresh = phone.queue([{ type: 'outing.start', together: true }]);
    const again = await phone.sync(0, [...rest, ...fresh]);
    expect(again.body.results.map((r) => r.error)).toEqual([...rest.map(() => 'invalid'), undefined]);
    expect(again.body.state!.stats).toMatchObject({ meters: 21 * 600, outings: 21 });
  });

  it('uses the live settings of the server and tells the phone about a new version', async () => {
    const phone = await world.parent();
    world.clock.advance(12 * MINUTE);
    const { rev } = await load(phone);
    const { live } = world.services;
    await live.save({ ...live.config, multipliers: { ...live.config.multipliers, xp: 3 } }, 'editor@example.com');
    const { body } = await phone.sync(rev, phone.queue([{ type: 'outing.start', together: false }, walk(100)]));
    expect(body.liveVersion).toBe(live.version);
    // 100 metres are worth one unit of experience, today three
    const usual = execute(
      (await load(await world.parent())).state,
      { type: 'outing.start', together: false },
      { now: world.clock.now(), tz: 0, content: live.content },
    );
    if (!usual.ok) throw new Error(usual.message);
    const walked = execute(usual.state, walk(100), { now: world.clock.now(), tz: 0, content: live.content });
    expect(body.state?.xp).toBe(walked.ok ? walked.state.xp : -1);
    await live.save({ ...live.config, multipliers: DEFAULT_LIVE.multipliers }, 'editor@example.com');
  });

  it('writes the family report and the ledger in the same step', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    world.clock.advance(12 * MINUTE);
    await kid.play(starter(), { type: 'outing.start', together: true }, walk(600), { type: 'outing.end' });
    const ledger = await world.db.query<{ currency: string; delta: number; reason: string }>(
      'SELECT currency, delta, reason FROM ledger WHERE player_id = $1 ORDER BY id',
      [kid.id],
    );
    expect(ledger).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reason: 'opening', currency: 'buttons' }),
        expect.objectContaining({ reason: 'starter.choose', delta: 1 }),
        expect.objectContaining({ reason: 'campfire', currency: 'buttons' }),
      ]),
    );
    const [day] = await world.db.query('SELECT day, meters, outings FROM player_days WHERE player_id = $1', [kid.id]);
    expect(day).toMatchObject({ meters: 600, outings: 1 });
  });

  it('takes up to 500 commands and half a megabyte', async () => {
    const phone = await world.parent();
    const { rev } = await load(phone);
    const flags = (n: number, more = ''): Command[] =>
      Array.from({ length: n }, (_, i) => ({ type: 'flag', key: `seen:${i % 20}${more}`, value: 1 }));
    expect(await phone.sync(rev, phone.queue(flags(501)))).toMatchObject({ status: 400, error: 'invalid' });
    const big = phone
      .queue(flags(500, 'x'.repeat(70)))
      .map((q) => ({ ...q, id: `${q.id}-${'y'.repeat(64 - q.id.length - 1)}` }));
    // more than other routes allow, and most of it is refused by the rules one by one
    expect(
      (
        await phone.sync(
          rev,
          [...big.slice(0, 480)].map((q) => ({
            ...q,
            cmd: { ...q.cmd, padding: 'z'.repeat(400) } as unknown as Command,
          })),
        )
      ).status,
    ).toBe(200);
    const huge = big.map((q) => ({ ...q, cmd: { ...q.cmd, padding: 'z'.repeat(1000) } as unknown as Command }));
    expect(await phone.sync(rev, huge)).toMatchObject({ status: 413, error: 'tooLarge' });
  });

  it('refuses an envelope that no phone writes', async () => {
    const phone = await world.parent();
    const { rev } = await load(phone);
    const good = { id: 'command-1', at: world.clock.now(), tz: 0, cmd: { type: 'tick', activeMs: 0 } };
    const bad = [
      { ...good, id: 'x' },
      { ...good, id: 'a b c d e f g' },
      { ...good, tz: 900 },
      { ...good, tz: 1.5 },
      { ...good, at: -1 },
      { ...good, at: '1' },
      { ...good, cmd: null },
      { ...good, cmd: {} },
      { ...good, playerId: randomUUID() },
    ];
    for (const command of bad)
      expect(
        await phone.send('POST', '/v1/player/sync', { rev, commands: [command] }),
        JSON.stringify(command),
      ).toMatchObject({ status: 400, error: 'invalid' });
    expect(await phone.send('POST', '/v1/player/sync', { rev, commands: [], playerId: randomUUID() })).toMatchObject({
      status: 400,
      error: 'invalid',
    });
    expect((await load(phone)).rev).toBe(rev);
  });
});
