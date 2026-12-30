/** A family plays without an account first and takes its friends along later. */
import type { PlayerState } from '@game/core';
import { BALANCE, DAY, dayKey, MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Play } from '../../../../packages/core/test/support/play.ts';
import { compareLedger } from '../../src/services/ledger.ts';
import { buy, buyer, outfit, pack, pass, sellShortcuts } from '../shop/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

const LIMIT = BALANCE.guestLimits;
let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const bring = (phone: Phone, state: PlayerState) => phone.call('POST /v1/player/import', { body: { state } });
const signals = (phone: Phone) =>
  world.db.query<{ rule: string; detail: string }>('SELECT rule, detail FROM signals WHERE player_id = $1', [phone.id]);

/** Somebody who has played a little on a phone without an account. */
function guest(): Play {
  const { content } = world.services.live;
  const p = new Play({
    content,
    now: world.clock.now() - DAY,
    guest: true,
    id: 'guest-phone',
    profile: { ageBand: 'tween', nickname: 'Quiet Fox' },
  });
  p.outside(true);
  p.walk(900);
  p.run({ type: 'outing.end' });
  return p;
}

describe('POST /v1/player/import', () => {
  it('takes over what was played, and what the grown-up has decided stays', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    await parent.ok('PUT /v1/family/players/:id/safety', {
      params: { id: kid.id },
      body: { radiusM: 300, dailyMinutes: 45 },
    });
    const before = await kid.ok('GET /v1/player');
    const p = guest();
    const { status, body } = await bring(kid, copy(p.state));
    expect(status).toBe(200);
    expect(body.state).toMatchObject({
      id: kid.id,
      guest: false,
      wallet: p.state.wallet,
      stats: p.state.stats,
      profile: { nickname: 'Brave Marmot', ageBand: 'kid' },
      safety: { radiusM: 300, dailyMinutes: 45, purchases: 'off' },
      seeds: before.state.seeds,
    });
    const friends = Object.values(body.state.creatures);
    expect(friends.map((c) => c.speciesId)).toEqual(Object.values(p.state.creatures).map((c) => c.speciesId));
    expect(friends.every((c) => c.bound)).toBe(true);
    expect(await compareLedger(world.db, kid.id, body.state)).toEqual([]);
    expect(await signals(kid)).toEqual([]);
    // and the game goes on
    world.clock.advance(10 * MINUTE);
    const { results } = await kid.play(
      { type: 'outing.start', together: true },
      { type: 'walk', meters: 200, ms: 5 * MINUTE, mode: 'steps', ring: 0 },
    );
    expect(results.every((r) => r.ok)).toBe(true);
  });

  it('has walks for the age that the grown-up has chosen, whatever was tapped on the phone before', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent, { ageBand: 'little' });
    const quest = world.services.live.content.questById.get('walk-round-the-block')!;
    const save = copy(guest().state);
    save.profile.ageBand = 'adult';
    save.quests.walk = [{ id: quest.id, objective: quest.objective, progress: 0, claimed: false }];
    save.walkGoal = { reached: 1, meters: 2100 };
    const { state } = (await bring(kid, save)).body;
    const [, second] = BALANCE.walkGoals.little;
    expect(state.profile.ageBand).toBe('little');
    expect(state.walkGoal).toEqual({ reached: 1, meters: second - 1 });
    const walk = state.quests.walk.find(({ id }) => id === quest.id)!;
    expect(walk.objective).toEqual({ kind: 'walk', meters: 300 });
  });

  it('keeps what a grown-up has bought before the child came along with its phone', async () => {
    await sellShortcuts(world, true);
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const offers = [outfit(world), pass(world), pack(world)];
    for (const { id } of offers) expect((await buy(world, parent, id, kid.id)).answer.status).toBe(200);
    const p = guest();
    const { body } = await bring(kid, copy(p.state));
    for (const x of offers.flatMap((o) => o.grants)) {
      if (x.type === 'pass') expect(body.state.passDays).toBe(x.days);
      if (x.type === 'cosmetic') expect(body.state.wardrobe.owned).toContain(x.id);
      // the free ride of the week does not come twice
      if (x.type === 'item') expect(body.state.bag[x.id], x.id).toBe((p.state.bag[x.id] ?? 0) + x.qty);
    }
    expect(Object.keys(body.state.creatures)).toHaveLength(Object.keys(p.state.creatures).length);
    expect(await compareLedger(world.db, kid.id, body.state)).toEqual([]);
    await sellShortcuts(world, false);
  });

  it('has room for everybody whom a guest has met in three years', async () => {
    const save = copy(guest().state);
    const [friend] = Object.values(save.creatures);
    for (let i = 0; Object.keys(save.creatures).length < 10_000; i++)
      save.creatures[`${i}-1q2w3e4`] = { ...friend!, uid: `${i}-1q2w3e4`, nickname: 'Sunny Pocket' };
    expect(JSON.stringify(save).length).toBeGreaterThan(2_000_000);
    const { status, body } = await bring(await world.parent(), save);
    expect(status).toBe(200);
    expect(Object.keys(body.state.creatures)).toHaveLength(Math.min(LIMIT.creatures, 10_000));
    // about a second for the server; the rest is this machine, which reads and compares two and a half megabytes
  }, 60_000);

  it('writes the day on which somebody has played last into the report of the family', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const { state } = guest();
    await bring(kid, copy(state));
    const { members } = await parent.ok('GET /v1/family/report', { query: { days: '7' } });
    const days = members.find((m) => m.playerId === kid.id)!.days;
    expect(days.filter((day) => day.meters > 0)).toEqual([
      expect.objectContaining({ dayKey: state.day.dayKey, meters: 900 }),
    ]);
  });

  it('knows no day that is still to come, and none that does not exist', async () => {
    const today = dayKey({ now: world.clock.now(), tz: 0 });
    for (const invented of ['9999-12-31', '2027-13-45', '2027-02-30', '0000-00-00']) {
      const phone = await world.parent();
      const save = copy(guest().state);
      Object.assign(save.day, { dayKey: invented, purified: 1.5 });
      expect((await bring(phone, save)).status, invented).toBe(200);
      const [row] = await world.db.query<{ seen: string | null; days: number }>(
        `SELECT last_day AS seen, (SELECT count(*) FROM player_days WHERE player_id = p.id) AS days
         FROM players p WHERE id = $1`,
        [phone.id],
      );
      expect(row!.seen === null || row!.seen <= today, `${invented}: last seen on ${row!.seen}`).toBe(true);
      expect(row!.days).toBe(0);
    }
  });

  it('joins the quest that the family is working on, and leaves the live map to the account', async () => {
    const phone = await world.parent();
    await phone.play({ type: 'tick', activeMs: 0 });
    const { state: before } = await phone.ok('GET /v1/player');
    expect(before.quests.family.length).toBeGreaterThan(0);
    const p = guest();
    p.set((s) => {
      s.profile.ageBand = 'adult';
      s.safety.modes.gps = true;
      s.quests.familyNumber = 99;
      s.quests.familyWeek = '2020-W01';
    });
    const { body } = await bring(phone, copy(p.state));
    const { family, familyNumber, familyWeek } = before.quests;
    expect(body.state.quests).toMatchObject({ family, familyNumber, familyWeek });
    expect(body.state.quests.walk).toHaveLength(p.state.quests.walk.length);
    expect(body.state.safety.modes.gps).toBe(false);
  });

  it('brings whoever was on the way, and marks the legend of a jar that a phone has filled', async () => {
    const parent = await world.parent();
    await parent.play({ type: 'tick', activeMs: 0 });
    const kid = await world.kid(parent);
    const { content } = world.services.live;
    const found = content.species.find((x) => x.rarity === 'rare' && x.role !== 'guardian')!;
    const save = copy(guest().state);
    const trail = { prismatic: true, size: 'normal', ring: 1, metersLeft: 90, mistShare: 0.5, expiresAt: 1 } as const;
    save.trails = [{ id: 't1', speciesId: found.id, ...trail }];
    // a phone that lies: the first globe is free and the jar is full
    const [first] = [...content.realms].sort((a, b) => a.order - b.order);
    Object.assign(save.realms[first!.id]!, { stage: first!.stages.length, cleared: true });
    save.quests.family[0]!.progress = 1e9;
    save.quests.familyWeek = '2020-W01';
    const { status, body } = await bring(kid, save);
    expect(status).toBe(200);
    const [own, legend, ...more] = body.state.trails;
    expect(own).toMatchObject({ speciesId: found.id, metersLeft: 90, prismatic: false, bound: true });
    expect(legend).toMatchObject({ metersLeft: BALANCE.spawn.legendTrailM, bound: true });
    expect(content.speciesById.get(legend!.speciesId)?.rarity).toBe('legendary');
    expect(more).toEqual([]);
    // the mark is in the database as well, not only in the answer
    expect((await kid.ok('GET /v1/player')).state.trails).toEqual(body.state.trails);
  });

  it('works once, and only for somebody who has not played yet', async () => {
    const phone = await world.parent();
    const save = copy(guest().state);
    expect((await bring(phone, save)).status).toBe(200);
    expect(await bring(phone, save)).toMatchObject({ status: 409, error: 'alreadyImported' });

    const other = await world.parent();
    await other.play({ type: 'starter.choose', speciesId: world.services.live.content.starters[0]! });
    expect(await bring(other, save)).toMatchObject({ status: 422, error: 'importRefused' });

    const twice = await world.parent();
    const together = await Promise.all([bring(twice, save), bring(twice, save), bring(twice, save)]);
    expect(together.map((a) => a.status).sort()).toEqual([200, 409, 409]);
  });

  it('is not stopped by the privacy guard when chance has written "lon" into the id of a creature', async () => {
    const phone = await world.parent();
    const save = copy(guest().state);
    const [friend] = Object.values(save.creatures);
    save.creatures['a7-17a9lon'] = { ...friend!, uid: 'a7-17a9lon' };
    const { status, body } = await bring(phone, save);
    expect(status).toBe(200);
    expect(Object.keys(body.state.creatures)).toHaveLength(Object.keys(save.creatures).length);
    expect(await bring(await world.parent(), { ...save, lon: 11.57 } as PlayerState)).toMatchObject({
      status: 400,
      error: 'privacy',
    });
  });

  it('refuses the save of an account and nonsense', async () => {
    const phone = await world.parent();
    const save = copy(guest().state);
    expect(await bring(phone, { ...save, guest: false })).toMatchObject({ status: 422, error: 'importRefused' });
    expect(await bring(phone, null as unknown as PlayerState)).toMatchObject({ status: 400, error: 'invalid' });
  });

  it('asks an app that is newer than this server to come again, instead of saying no for ever', async () => {
    const phone = await world.parent();
    const save = copy(guest().state);
    const newer = await bring(phone, { ...save, schema: save.schema + 1 });
    expect(newer).toMatchObject({ status: 503, error: 'busy', body: { retryAfter: 60 } });
    // nothing was taken over in the meantime, so the same phone can still bring everything
    expect(await bring(phone, save)).toMatchObject({ status: 200 });
  });

  it('cuts off what nobody can have, and remembers it', async () => {
    const phone = await world.parent();
    const save = copy(guest().state);
    const [friend] = Object.values(save.creatures);
    Object.assign(save, {
      level: 50,
      wallet: { buttons: 9_999_999, thread: 9_999_999 },
      passDays: 900,
    });
    Object.assign(save.safety, {
      purchases: 'on',
      monthlyCapCents: 99_999_999,
      modes: { gps: true, steps: true, stroll: true },
    });
    Object.assign(save.day, { meters: 1e9, activeMs: 1e12, purified: 1e6, talks: 2.5, dayKey: '2027-03-10' });
    save.creatures.forged = { ...friend!, uid: 'forged', bound: false, level: 99 };
    const { status, body } = await bring(phone, save);
    expect(status).toBe(200);
    expect(body.state).toMatchObject({
      level: LIMIT.level,
      wallet: { buttons: LIMIT.buttons, thread: LIMIT.thread },
      passDays: 0,
      safety: { purchases: 'off', monthlyCapCents: BALANCE.limits.monthlyCapCents },
    });
    expect(Object.values(body.state.creatures).every((c) => c.bound)).toBe(true);
    expect(await signals(phone)).toEqual([{ rule: 'save', detail: 'level of the save' }]);
    const [day] = await world.db.query<{ meters: number }>(
      'SELECT max(meters) AS meters FROM player_days WHERE player_id = $1',
      [phone.id],
    );
    expect(day!.meters).toBe(BALANCE.limits.metersPerDay);
    expect(await compareLedger(world.db, phone.id, body.state)).toEqual([]);
  });

  it('survives any kind of rubbish', async () => {
    const rubbish: unknown[] = [
      {},
      { creatures: 7, realms: [], bag: 'x', quests: null },
      {
        creatures: { a: null },
        album: { x: 5 },
        personal: [null, 3],
        day: null,
        safety: 5,
        profile: [],
        stats: 'x',
        wallet: null,
      },
      { trails: [{ speciesId: { toString: 1, valueOf: 1 } }], encounter: { speciesId: { toString: 1 } } },
    ];
    for (const more of rubbish) {
      const phone = await world.parent();
      const { status, body } = await bring(phone, {
        schema: 1,
        guest: true,
        id: 'x',
        ...(more as object),
      } as PlayerState);
      expect(status, JSON.stringify(more)).toBe(200);
      expect(body.state).toMatchObject({ id: phone.id, guest: false });
      expect(await compareLedger(world.db, phone.id, body.state)).toEqual([]);
    }
    expect(world.log.filter((l) => l.includes('unexpected error'))).toEqual([]);
  });
});
