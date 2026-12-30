/** What a modified app may try. Honest families never meet these rules. */
import type { Command, PlayerState, QueuedCommand } from '@game/core';
import { BALANCE, DAY, HOUR, MAX_SLOTS, MINUTE, spawnWindow, wildAt } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { forgetOldCommands } from '../../src/services/sync.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

const TRUST = BALANCE.trust;
let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const walk = (meters: number, ms: number): Command => ({ type: 'walk', meters, ms, mode: 'steps', ring: 0 });
const load = (phone: Phone) => phone.ok('GET /v1/player');
const signals = async (phone: Phone) =>
  (
    await world.db.query<{ rule: string }>('SELECT DISTINCT rule FROM signals WHERE player_id = $1 ORDER BY rule', [
      phone.id,
    ])
  ).map((s) => s.rule);

/** Sends commands and returns the errors in the same order. */
async function send(phone: Phone, commands: QueuedCommand[]): Promise<Array<string | undefined>> {
  const { rev } = await load(phone);
  const { body, status } = await phone.sync(rev, commands);
  expect(status).toBe(200);
  return body.results.map((r) => r.error);
}

/** Somebody who is outside and has walked nothing yet. */
async function walker(): Promise<Phone> {
  const phone = await world.parent();
  await phone.play(
    { type: 'starter.choose', speciesId: world.services.live.content.starters[0]! },
    { type: 'outing.start', together: false },
  );
  return phone;
}

describe('commands of the server', () => {
  it('are refused from every phone, also from a grown-up', async () => {
    const parent = await world.parent();
    const before = await load(parent);
    const forged = [
      { type: 'sys.grant', grants: [{ type: 'buttons', amount: 1_000_000 }], reason: 'gift' },
      { type: 'sys.purchase', offer: 'moon-chest', orderId: 'x' },
      { type: 'sys.seeds', seeds: { '2027-03-10': 1 } },
      { type: 'sys.match', stage: 'x' },
      { type: 'sys.family', weekKey: '2027-W10', others: 100_000 },
      { type: 'sys.trade', giveUid: 'c1', receive: {} },
      { type: 'sys.revoke', grants: [], reason: 'x' },
      { type: 'sys.something.new' },
    ] as unknown as Command[];
    expect(await send(parent, parent.queue(forged))).toEqual(forged.map(() => 'forbidden'));
    expect((await load(parent)).state).toEqual(before.state);
    expect(await signals(parent)).toEqual(['forged']);
  });

  it('that nobody knows, or that have a strange form, do no harm', async () => {
    const phone = await world.parent();
    const strange = [
      { type: 'give.me.everything' },
      { type: 'constructor' },
      { type: '__proto__' },
      { type: 'tick' },
      { type: 'tick', activeMs: null },
      { type: 'walk', meters: '5', ms: 1000, mode: 'steps', ring: 0 },
      { type: 'walk', meters: 5, ms: 1000, mode: 'car', ring: 0 },
      { type: 'walk', meters: 5, ms: 1000, mode: 'steps', ring: 0, extra: true },
      { type: 'creature.release', uids: Array.from({ length: 501 }, () => 'x') },
      { type: 'profile.update', patch: { nickname: 'Brave Marmot', level: 99 } },
      { type: 'flag', key: 'bought:vip', value: 1 },
    ] as unknown as Command[];
    expect(await send(phone, phone.queue(strange))).toEqual([
      'unknown',
      'unknown',
      'unknown',
      ...Array<string>(7).fill('invalid'),
      'forbidden',
    ]);
    expect(await signals(phone)).toEqual(['malformed']);
  });

  it('for grown-ups do not work for a child', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const relax: Command = { type: 'safety.update', patch: { dailyMinutes: 0, quietFrom: 0, quietTo: 0 } };
    expect(await send(kid, kid.queue([relax, { type: 'profile.update', patch: { ageBand: 'adult' } }]))).toEqual([
      'parentOnly',
      'parentOnly',
    ]);
    expect(await send(parent, parent.queue([relax]))).toEqual([undefined]);
  });

  it('cannot switch on purchases, not even for a grown-up', async () => {
    const parent = await world.parent();
    expect(
      await send(
        parent,
        parent.queue([
          { type: 'safety.update', patch: { purchases: 'on' } },
          { type: 'safety.update', patch: { monthlyCapCents: 10_000 } },
        ]),
      ),
    ).toEqual(['forbidden', 'forbidden']);
    expect((await load(parent)).state.safety.purchases).toBe('off');
  });
});

describe('time', () => {
  it('may be a little ahead, but nothing comes from the future', async () => {
    const phone = await world.parent();
    const now = world.clock.now();
    const tick: Command = { type: 'tick', activeMs: 0 };
    expect(
      await send(phone, [
        ...phone.queue([tick], now + TRUST.futureMs + 1),
        ...phone.queue([tick], now + TRUST.futureMs),
      ]),
    ).toEqual(['invalid', undefined]);
  });

  it('may be as old as a long holiday, but nothing that could have been played before is played again', async () => {
    const phone = await world.parent();
    const tick: Command = { type: 'tick', activeMs: 0 };
    const start = world.clock.now();
    world.clock.advance(30 * DAY);
    // the first one is as old as the account itself
    const holiday = [0, 1, 2 * DAY, 29 * DAY].map((later) => phone.queue([tick], start + later)[0]!);
    expect(await send(phone, holiday)).toEqual(holiday.map(() => undefined));

    // The ids are forgotten a day after a command has become too old, so whoever waits for that comes too late
    const remembered = () => world.db.query('SELECT 1 FROM command_ids WHERE player_id = $1', [phone.id]);
    world.clock.advance(TRUST.maxAgeMs + DAY + 1);
    expect(await remembered()).toHaveLength(holiday.length);
    await forgetOldCommands(world.db, world.clock.now());
    expect(await remembered()).toEqual([]);
    const later = phone.queue([tick], start + 29 * DAY + 1);
    expect(await send(phone, [...holiday, ...later])).toEqual([...holiday.map(() => 'invalid'), undefined]);
    // a little behind is only put right
    expect(await send(phone, phone.queue([tick], world.clock.now() - TRUST.maxAgeMs))).toEqual([undefined]);
  });

  it('never runs backwards', async () => {
    const phone = await world.parent();
    world.clock.advance(3 * DAY);
    const now = world.clock.now();
    const { rev } = await load(phone);
    const tick: Command = { type: 'tick', activeMs: 0 };
    // yesterday again, to get the gifts of the day a second time
    const { body } = await phone.sync(rev, [
      ...phone.queue([tick], now),
      ...phone.queue([tick], now - 2 * DAY),
      ...phone.queue([tick], now),
    ]);
    expect(body.results.every((r) => r.ok)).toBe(true);
    // the phone has calculated with another time, so it gets the right state
    expect(body.state?.updatedAt).toBe(now);
    expect(body.state?.day.dayKey).toBe(new Date(now).toISOString().slice(0, 10));
  });

  it('for walking has to have passed', async () => {
    const phone = await walker();
    world.clock.advance(10 * MINUTE);
    const long = walk(3000, HOUR);
    expect(
      await send(phone, phone.queue([long, walk(600, 10 * MINUTE), walk(100, TRUST.toleranceMs), walk(1, 1000)])),
    ).toEqual(['invalid', undefined, undefined, 'invalid']);
    expect(await signals(phone)).toEqual(['time']);
    expect((await load(phone)).state.stats.meters).toBe(700);
  });

  it('that has passed cannot be saved up for one long walk', async () => {
    const phone = await walker();
    await phone.play({ type: 'outing.end' });
    world.clock.advance(2 * HOUR);
    const start = phone.queue([{ type: 'outing.start', together: false }]);
    expect(
      await send(phone, [...start, ...phone.queue([walk(5000, TRUST.pocketMs), walk(5000, TRUST.pocketMs)])]),
    ).toEqual([undefined, undefined, 'invalid']);
  });

  it('of play is never longer than the time that has passed', async () => {
    const phone = await walker();
    world.clock.advance(MINUTE);
    // two minutes are the most that one tick can count, whatever it says
    const ticks = Array.from({ length: 5 }, (): Command => ({ type: 'tick', activeMs: HOUR }));
    expect(await send(phone, phone.queue(ticks))).toEqual([undefined, 'invalid', 'invalid', 'invalid', 'invalid']);
    expect((await load(phone)).state.day.activeMs).toBeLessThanOrEqual(2 * MINUTE);
  });
});

describe('a clock that was ahead, as somebody says', () => {
  const wildIn = (state: PlayerState, at: number, count: number): Command[] => {
    const window = spawnWindow(at);
    return Array.from({ length: MAX_SLOTS }, (_, slot) => slot)
      .filter((slot) => wildAt(world.services.live.content, state, 0, slot, window, 0))
      .slice(0, count)
      .map((slot) => ({ type: 'purify.start', from: { kind: 'wild', slot, window, ring: 0 }, mode: 'steps' }));
  };
  const shown = (queue: QueuedCommand[], ahead: number): QueuedCommand[] =>
    queue.map((one) => ({ ...one, shownAt: one.at + ahead }));

  it('does not bring a command out of the future', async () => {
    const phone = await world.parent();
    const at = world.clock.now() + HOUR;
    const [early] = phone.queue([{ type: 'tick', activeMs: 0 }], at);
    expect(await send(phone, [{ ...early!, shownAt: at + DAY }])).toEqual(['invalid']);
  });

  it.each(['tomorrow', -1, 1.5, null, 9e15])('is a time or nothing: %s', async (shownAt) => {
    const phone = await world.parent();
    const [tick] = phone.queue([{ type: 'tick', activeMs: 0 }]);
    const { status } = await phone.sync(1, [{ ...tick!, shownAt } as unknown as QueuedCommand]);
    expect(status).toBe(400);
  });

  it('meets nobody faster', async () => {
    const phone = await walker();
    const { state } = await load(phone);
    const at = world.clock.now() + 2 * DAY;
    const errors = await send(phone, shown(phone.queue(wildIn(state, at, 20)), 2 * DAY));
    expect(errors.filter((e) => e === 'notReady').length).toBeGreaterThanOrEqual(20 - TRUST.encounterBurst);
    expect(await signals(phone)).toEqual(['speed']);
  });

  it('meets nobody twice, and nobody who is further away than the family has been told', async () => {
    const phone = await walker();
    await world.db.query(`UPDATE players SET state = jsonb_set(state, '{light,current}', '1000') WHERE id = $1`, [
      phone.id,
    ]);
    const { state } = await load(phone);
    const now = world.clock.now();
    const [first] = wildIn(state, now + 2 * DAY, 1);
    // a clock that jumps ends the walk, so the next one begins there
    const start: Command = { type: 'outing.start', together: false };
    const tick: Command = { type: 'tick', activeMs: 0 };
    const queue = shown(phone.queue([tick, start, first!, first!]), 2 * DAY);
    expect(await send(phone, queue)).toEqual([undefined, undefined, undefined, 'alreadyClaimed']);
    const months: Command = {
      type: 'purify.start',
      from: { kind: 'wild', slot: 1, window: spawnWindow(now + 60 * DAY), ring: 0 },
      mode: 'steps',
    };
    expect(await send(phone, shown(phone.queue([tick, start, months]), 60 * DAY))).toEqual([
      undefined,
      undefined,
      'notFound',
    ]);
    // the day is really there
    world.clock.advance(2 * DAY);
    expect(await send(phone, phone.queue([tick, start, first!]))).toEqual([undefined, undefined, 'alreadyClaimed']);
  });

  it('is needed for a half hour that has not come, and does not reach into another year', async () => {
    const phone = await walker();
    const { state } = await load(phone);
    const now = world.clock.now();
    const start: Command = { type: 'outing.start', together: false };
    const tick: Command = { type: 'tick', activeMs: 0 };
    const [tomorrow] = wildIn(state, now + DAY, 1);
    // not without the mark, not with one of another day, and not with one that lies behind
    for (const ahead of [null, 3 * DAY, -DAY]) {
      const queue = phone.queue([tick, start, tomorrow!]);
      const errors = await send(phone, ahead === null ? queue : shown(queue, ahead));
      expect(errors.at(-1), String(ahead)).toBe('notFound');
    }
    const far: Command = {
      type: 'purify.start',
      from: { kind: 'wild', slot: 1, window: spawnWindow(now + 365 * DAY), ring: 0 },
      mode: 'steps',
    };
    for (const ahead of [0, 365 * DAY])
      expect((await send(phone, shown(phone.queue([tick, start, far]), ahead))).at(-1)).toBe('notFound');
    for (const window of [-1, 0.5, 2 ** 53, 1e308]) {
      const strange = {
        type: 'purify.start',
        from: { kind: 'wild', slot: 1, window, ring: 0 },
        mode: 'steps',
      } as const;
      const [error] = await send(phone, shown(phone.queue([strange]), DAY));
      expect(['invalid', 'notFound']).toContain(error);
    }
    expect((await load(phone)).state.stats.purified).toBe(0);
    expect((await load(phone)).state.encounter).toBeNull();
  });

  it('means nothing to everything that has nothing to do with the map', async () => {
    const phone = await walker();
    const { content } = world.services.live;
    const basket = content.offers.find((x) => x.dailyCap && x.price.currency === 'buttons')!;
    await world.db.query(`UPDATE players SET state = jsonb_set(state, '{wallet,buttons}', '5000') WHERE id = $1`, [
      phone.id,
    ]);
    const uid = Object.keys((await load(phone)).state.creatures)[0]!;
    const often: Command[] = [
      { type: 'shop.buy', offer: basket.id },
      { type: 'creature.rename', uid, nickname: 'Pudding' },
      { type: 'safety.update', patch: { purchases: true } } as unknown as Command,
      { type: 'sys.grant', grants: [{ type: 'buttons', amount: 1 }], reason: 'gift' } as unknown as Command,
    ];
    let bought = 0;
    for (const ahead of [0, DAY, 2 * DAY, 9 * DAY, 400 * DAY, 8.6e15 - world.clock.now()]) {
      world.clock.advance(MINUTE);
      const [shop, , , forged] = await send(phone, shown(phone.queue([...often, ...often]), ahead));
      if (shop === undefined) bought++;
      expect(forged).toBe('forbidden');
    }
    expect(bought).toBeLessThanOrEqual(basket.dailyCap!);
    const { state } = await load(phone);
    const cost = basket.price.currency === 'buttons' ? basket.price.amount : Number.NaN;
    expect(state.wallet.buttons).toBe(5000 - cost * basket.dailyCap!);
    expect(state.updatedAt).toBeLessThanOrEqual(world.clock.now());
  });

  it('brings nothing that an honest family has not, however often it says that another day has come', async () => {
    const { campfiresPerDay } = BALANCE.limits;
    const outing: Command[] = [
      { type: 'outing.end' },
      { type: 'outing.start', together: true },
      walk(300, 5 * MINUTE),
      { type: 'tick', activeMs: 0 },
    ];
    const phone = await walker();
    await world.db.query(`UPDATE players SET state = jsonb_set(state, '{passDays}', '3') WHERE id = $1`, [phone.id]);
    const [before] = await world.db.query<{ state: object; guard: object }>(
      'SELECT state, guard FROM players WHERE id = $1',
      [phone.id],
    );
    const begin = world.clock.now();
    /** The same afternoon of the same family once more. */
    const play = async (aheadBy: number) => {
      world.clock.set(begin);
      await world.db.query('UPDATE players SET state = $2, guard = $3 WHERE id = $1', [
        phone.id,
        JSON.stringify(before!.state),
        JSON.stringify(before!.guard),
      ]);
      for (let time = 0; time < campfiresPerDay + 4; time++) {
        world.clock.advance(10 * MINUTE);
        const queue = phone.queue(outing);
        await send(phone, aheadBy ? shown(queue, time * aheadBy) : queue);
      }
      const { day, wallet, bag, light, quests, passDays, xp, level, stats, trail } = (await load(phone)).state;
      return { day, wallet, bag, light, xp, level, stats, trail, passDays, week: quests.weekKey, page: quests.page };
    };
    const honest = await play(0);
    expect(honest.day.uses).toMatchObject({ handshake: campfiresPerDay, campfire: campfiresPerDay });
    // the days of a pass are only used up by days that are there
    expect(honest.passDays).toBe(2);
    expect(await play(0)).toEqual(honest);
    expect(await play(HOUR)).toEqual(honest);
    expect(await play(DAY)).toEqual(honest);
  });
});

describe('speed and daily maximums', () => {
  it('nobody meets twenty creatures in one second', async () => {
    const phone = await walker();
    const meet: Command = { type: 'purify.start', from: { kind: 'personal', id: 'nobody' }, mode: 'steps' };
    const errors = await send(phone, phone.queue(Array.from({ length: 20 }, () => meet)));
    expect(errors.filter((e) => e === 'notReady')).toHaveLength(20 - TRUST.encounterBurst);
    expect(await signals(phone)).toEqual(['speed']);
    world.clock.advance(TRUST.encounterMs);
    expect(await send(phone, phone.queue([meet, meet]))).toEqual(['notFound', 'notReady']);
  });

  it('nobody does more in a day than a day can hold', async () => {
    const phone = await walker();
    const set = (guard: object) =>
      world.db.query('UPDATE players SET guard = guard || $2 WHERE id = $1', [phone.id, JSON.stringify(guard)]);
    await set({ wells: TRUST.wellsPerDay });
    expect(await send(phone, phone.queue([{ type: 'well.open', at: { kind: 'map', slot: 1 } }]))).toEqual(['dailyCap']);
    await set({ commands: TRUST.commandsPerDay - 1 });
    const tick: Command = { type: 'tick', activeMs: 0 };
    expect(await send(phone, phone.queue([tick, tick]))).toEqual([undefined, 'dailyCap']);
    await world.db.query(
      "UPDATE players SET guard = guard || '{\"commands\": 0}', state = jsonb_set(state, '{day,purified}', $2) WHERE id = $1",
      [phone.id, String(TRUST.purifiedPerDay)],
    );
    expect(
      await send(phone, phone.queue([{ type: 'purify.start', from: { kind: 'personal', id: 'x' }, mode: 'steps' }])),
    ).toEqual(['dailyCap']);
    expect(await signals(phone)).toEqual(['daily']);
    // the next morning everything starts again, but not for somebody who only pretends to have flown west
    world.clock.advance(DAY);
    expect(await send(phone, phone.queue([tick]))).toEqual([undefined]);
    await set({ commands: TRUST.commandsPerDay });
    expect(await send(phone, phone.queue([tick], world.clock.now(), -12 * 60))).toEqual(['dailyCap']);
  });

  it('nobody keeps the server busy with endless Cheer-Offs', async () => {
    const phone = await walker();
    const actions = Array.from({ length: 1000 }, () => ({ lane: 0, do: 'cheer' as const, timing: 0.5 }));
    const fight: Command = { type: 'match.finish', stage: 'x', seed: 1, actions };
    const errors = await send(phone, phone.queue([fight, fight, fight, fight]));
    expect(errors[3]).toBe('busy');
    expect(errors.slice(0, 3)).not.toContain('busy');
  });
});
