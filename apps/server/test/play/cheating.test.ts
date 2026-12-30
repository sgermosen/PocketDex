/** What a modified app may try. Honest families never meet these rules. */
import type { Command, QueuedCommand } from '@game/core';
import { BALANCE, DAY, HOUR, MINUTE } from '@game/core';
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
