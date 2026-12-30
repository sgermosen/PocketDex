/**
 * One jar for the whole family: what one of them walks, everybody has, on every phone. When something is news and when a
 * jar is full is tested with the rules (packages/core/test/quests.test.ts). Here it is about who is told, that nobody
 * waits for anybody else, and that a reward comes once.
 *
 * In memory the requests only come close together. On a real PostgreSQL they overlap: TEST_DATABASE_URL=...
 */
import { rawContentIn } from '@game/content';
import type { Command, PlayerState } from '@game/core';
import { BALANCE, DAY, DEFAULT_LIVE, dayKey, HOUR, questDone, targetOf, weekOf } from '@game/core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Play } from '../../../packages/core/test/support/play.ts';
import { findMismatches } from '../src/cli/reconcile.ts';
import { removeOld } from '../src/jobs/cleaning.ts';
import { noticesOf } from './friends/support.ts';
import { duringChange } from './support/during.ts';
import type { Phone } from './support/phone.ts';
import type { World } from './support/world.ts';
import { START, startWorld } from './support/world.ts';

/** The family walks 6 kilometres together. */
const QUEST = 'family-six-k';
const GOAL = 6000;
const STEP = GOAL * BALANCE.quests.familyStep;

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());
/** Every story begins in the morning, because children do not walk at night. */
beforeEach(() => world.clock.set(START + Math.ceil((world.clock.now() - START) / DAY) * DAY));
afterEach(async () => {
  vi.restoreAllMocks();
  await world.settled();
  expect(world.log.filter((line) => line.includes('background work failed'))).toEqual([]);
});

const familyQuests = () => world.services.live.content.quests.filter((q) => q.tier === 'family');
const thisWeek = () => weekOf(dayKey({ now: world.clock.now(), tz: 0 }));

/** A grown-up and children who have finished the quests before this one, normally the one with the metres. */
async function family(kids = 1, quest = QUEST): Promise<Phone[]> {
  const parent = await world.parent();
  const phones = [parent];
  for (let i = 0; i < kids; i++) phones.push(await world.kid(parent));
  const { base, players } = world.services;
  const number = familyQuests().findIndex((q) => q.id === quest);
  await base.db.tx(async (t) => {
    for (const row of (await players.lock(t, idsOf(phones))).values()) {
      players.give(row, { type: 'sys.family', number, week: thisWeek(), others: 0 });
      await players.save(t, row);
    }
  });
  // this was news as well, and whoever still tells it would carry the first steps of the story along
  await world.settled();
  return phones;
}
const idsOf = (phones: readonly Phone[]): string[] => phones.map((phone) => phone.id);

const pace = (meters: number): number => Math.ceil((meters / 1.2) * 1000);
/** An outing that is running already refuses to start again, and that changes nothing. */
const onFoot = (meters: number): Command[] => [
  { type: 'outing.start', together: true },
  { type: 'walk', meters, ms: pace(meters), mode: 'steps', ring: 0 },
];
async function send(phone: Phone, commands: Command[]): Promise<PlayerState> {
  const { results, state } = await phone.ok('POST /v1/player/sync', {
    body: { rev: 0, commands: phone.queue(commands) },
  });
  expect(results.at(-1)).toMatchObject({ ok: true });
  return state!;
}
async function walk(phone: Phone, meters: number): Promise<void> {
  world.clock.advance(pace(meters));
  await send(phone, onFoot(meters));
  await world.settled();
}

const questsOf = async (phone: Phone) => (await phone.ok('GET /v1/player')).state.quests;
/** What each of them did and what each has heard of the others. */
const jars = (...phones: Phone[]) =>
  Promise.all(
    phones.map(async (phone) => {
      const [q] = (await questsOf(phone)).family;
      return [q!.progress, q!.others ?? 0];
    }),
  );
const full = (...phones: Phone[]) =>
  Promise.all(phones.map(async (phone) => questDone((await questsOf(phone)).family[0]!)));
const revisions = async (phones: readonly Phone[]): Promise<number[]> => {
  const rows = await world.db.query<{ id: string; rev: number }>(
    'SELECT id, rev FROM players WHERE id = ANY($1::UUID[])',
    [idsOf(phones)],
  );
  return phones.map((phone) => rows.find((row) => row.id === phone.id)!.rev);
};
/** How often somebody got the buttons of this quest. */
const rewards = async (phone: Phone, quest = QUEST): Promise<number> =>
  (
    await world.db.query("SELECT 1 FROM ledger WHERE player_id = $1 AND currency = 'buttons' AND reason = $2", [
      phone.id,
      `quest:${quest}`,
    ])
  ).length;
/** The server falls over between the walk of somebody and the news about it. */
const silently = async (work: () => Promise<unknown>): Promise<void> => {
  const look = vi.spyOn(world.services.familyNews, 'look').mockImplementation(() => {});
  await work();
  look.mockRestore();
};

/**
 * How many transactions the server began, and how many of them waited for each other in a circle: only then one of them
 * runs a second time (db/client.ts).
 */
async function transactionsOf(work: () => Promise<unknown>): Promise<{ begun: number; circles: number }> {
  let [begun, circles] = [0, 0];
  const { tx } = world.db;
  world.db.tx = (inside) => {
    let runs = 0;
    begun++;
    return tx((t) => {
      if (runs++) circles++;
      return inside(t);
    });
  };
  await work().finally(() => {
    world.db.tx = tx;
  });
  return { begun, circles };
}

describe('a walk', () => {
  it('fills the jar of everybody, and is no news for whoever walks and for other families', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    const strangers = await family();
    const heard = await noticesOf(world, () => walk(mum, 900));
    expect(heard).toEqual([{ topic: 'state', players: [kid.id] }]);
    expect(await jars(mum, kid, ...strangers)).toEqual([
      [900, 0],
      [0, 900],
      [0, 0],
      [0, 0],
    ]);
    await walk(kid, 600);
    expect(await jars(mum, kid)).toEqual([
      [900, 600],
      [600, 900],
    ]);
  });

  it('the last metre makes it full on both phones, and each collects the reward once', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(mum, 3400);
    await walk(kid, 2599);
    expect(await full(mum, kid)).toEqual([false, false]);
    await walk(kid, 1);
    expect(await full(mum, kid)).toEqual([true, true]);
    for (const phone of [mum, kid]) {
      const claim = () =>
        phone.ok('POST /v1/player/sync', {
          body: { rev: 0, commands: phone.queue([{ type: 'quest.claim', id: QUEST }]) },
        });
      const both = await Promise.all([claim(), claim()]);
      expect(both.flatMap(({ results }) => results.map((r) => r.error ?? 'collected')).sort()).toEqual([
        'alreadyClaimed',
        'collected',
      ]);
      expect(await rewards(phone)).toBe(1);
    }
    // the next one comes with the next week, for both at the same time, and nothing is paid twice
    world.clock.advance(7 * DAY);
    await send(kid, [{ type: 'tick', activeMs: 0 }]);
    await world.settled();
    const [first, second] = [await questsOf(mum), await questsOf(kid)];
    expect(first.familyWeek).toBe(thisWeek());
    expect(first.family).toMatchObject([{ progress: 0, claimed: false }]);
    expect(first.family[0]!.id).not.toBe(QUEST);
    expect([second.familyNumber, second.familyWeek]).toEqual([first.familyNumber, first.familyWeek]);
    expect([await rewards(mum), await rewards(kid)]).toEqual([1, 1]);
    expect((await findMismatches(world.db)).mismatches).toEqual([]);
  });

  it('fills one jar a week, also when one of them is where it is still last week', async () => {
    while (new Date(world.clock.now()).getUTCDay() !== 1) world.clock.advance(DAY);
    const [mum, kid, traveller] = (await family(2)) as [Phone, Phone, Phone];
    await walk(mum, 4000);
    await walk(kid, 2000);
    expect(await full(mum, kid, traveller)).toEqual([true, true, true]);
    const { familyNumber } = await questsOf(mum);
    // Sunday evening on the other side of the Earth, and the first look at the game in that week
    const { results } = await traveller.ok('POST /v1/player/sync', {
      body: { rev: 0, commands: traveller.queue([{ type: 'tick', activeMs: 0 }], world.clock.now(), -12 * 60) },
    });
    expect(results).toMatchObject([{ ok: true }]);
    await world.settled();
    for (const phone of [mum, kid, traveller])
      expect(await questsOf(phone)).toMatchObject({ familyNumber, familyWeek: thisWeek(), family: [{ id: QUEST }] });
    world.clock.advance(7 * DAY);
    await send(traveller, [{ type: 'tick', activeMs: 0 }]);
    await world.settled();
    for (const phone of [mum, kid, traveller]) {
      expect(await questsOf(phone)).toMatchObject({ familyNumber: familyNumber + 1, familyWeek: thisWeek() });
      expect(await rewards(phone)).toBe(1);
    }
  });

  it('in forty small pieces is told at most twenty times, and the last piece at once', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(kid, 100);
    const [before] = await revisions([kid]);
    for (let piece = 1; piece < 40; piece++) {
      await walk(mum, 150);
      expect(await full(mum, kid)).toEqual([false, false]);
    }
    await walk(mum, 60);
    expect(await full(mum, kid)).toEqual([true, true]);
    const [after] = await revisions([kid]);
    expect(after! - before!).toBe(20);
  }, 60_000);

  it('of an hour with four phones costs fewer than a hundred saves more', async () => {
    const phones = await family(3);
    const before = await revisions(phones);
    const heard = await noticesOf(world, async () => {
      // 4 km/h, and every phone tells the server twice a minute
      for (let i = 0; i < 120; i++) {
        world.clock.advance(HOUR / 120);
        const commands = onFoot(4000 / 120).map((c) => (c.type === 'walk' ? { ...c, ms: HOUR / 120 } : c));
        for (const phone of phones) await send(phone, commands);
        await world.settled();
      }
    });
    expect(await full(...phones)).toEqual([true, true, true, true]);
    const after = await revisions(phones);
    const more = after.reduce((sum, rev, i) => sum + rev - before[i]! - 120, 0);
    expect(more).toBe(heard.length);
    expect(more).toBeGreaterThan(40);
    expect(more).toBeLessThan(100);
  }, 120_000);
});

it('a Cheer-Off that three of them win at one table counts for all four, although no phone has told the server', async () => {
  const phones = await family(3, 'family-talks');
  const { base, players } = world.services;
  // like services/cheer-offs.ts
  const win = async (): Promise<void> => {
    await base.db.tx(async (t) => {
      for (const row of (await players.lock(t, idsOf(phones.slice(0, 3)))).values()) {
        players.give(row, { type: 'sys.match', stage: 'of-somebody-else' });
        await players.save(t, row, { tell: true });
      }
    });
    await world.settled();
  };
  await win();
  expect(await jars(...phones)).toEqual([
    [1, 2],
    [1, 2],
    [1, 2],
    [0, 3],
  ]);
  await win();
  expect(await full(...phones)).toEqual([false, false, false, false]);
  // eight things together
  await win();
  expect(await full(...phones)).toEqual([true, true, true, true]);
});

describe('at the same moment', () => {
  it('three phones, twenty times: nobody waits in a circle, and all sums are right', async () => {
    const phones = await family(2);
    const together = async (meters: number): Promise<void> => {
      world.clock.advance(pace(meters));
      await Promise.all(phones.map((phone) => send(phone, onFoot(meters))));
    };
    const { circles } = await transactionsOf(async () => {
      for (let round = 0; round < 20; round++) await together(95);
      await world.settled();
      for (const [progress, others] of await jars(...phones)) {
        expect(progress).toBe(1900);
        expect(others).toBeLessThanOrEqual(3800);
        expect(others).toBeGreaterThan(3800 - STEP);
      }
      expect(await full(...phones)).toEqual([false, false, false]);
      await together(100);
      await world.settled();
    });
    expect(await full(...phones)).toEqual([true, true, true]);
    expect(circles).toBe(0);
  }, 60_000);

  it('a step that is no news locks nobody', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(mum, 900);
    // its own sync, and with news one more for everybody else
    expect(await transactionsOf(() => walk(mum, STEP / 2))).toEqual({ begun: 1, circles: 0 });
    expect(await transactionsOf(() => walk(mum, STEP / 2))).toEqual({ begun: 2, circles: 0 });
    expect(await jars(kid)).toEqual([[0, 900 + STEP]]);
  });

  it('two looks write once', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await silently(() => walk(mum, 900));
    const { family: home } = await mum.ok('GET /v1/me');
    const [before] = await revisions([kid]);
    for (let i = 0; i < 5; i++) world.services.familyNews.look(home.id);
    await world.settled();
    expect(await revisions([kid])).toEqual([before! + 1]);
    expect(await jars(kid)).toEqual([[0, 900]]);
  });

  it('a family that is just being deleted is left in peace', async () => {
    const { base, familyNews, farewell } = world.services;
    /** A DELETE takes the rows as they lie on the disk. */
    const onDisk = (phones: readonly Phone[]) =>
      base.db.query<{ id: string; family_id: string }>(
        'SELECT id, family_id FROM players WHERE id = ANY($1::UUID[]) ORDER BY ctid',
        [idsOf(phones)],
      );
    // a family with news in which this order begins with somebody else than the order of the ids: three out of four
    let phones: Phone[];
    let held: Awaited<ReturnType<typeof onDisk>>[number] | undefined;
    do {
      phones = await family(3);
      await silently(() => walk(phones[0]!, 900));
      [held] = await onDisk(phones);
    } while (held!.id === idsOf(phones).sort()[0]);
    const { circles } = await transactionsOf(() =>
      // a phone syncs, so both have to wait: first the deletion, then the look
      duringChange(base.db, ['SELECT 1 FROM players WHERE id = $1 FOR UPDATE', [held!.id]], async () => {
        const gone = base.db.tx((t) => farewell.eraseFamily(t, held!.family_id));
        await new Promise((resolve) => setTimeout(resolve, 100));
        familyNews.look(held!.family_id);
        await gone;
        await world.settled();
      }),
    );
    expect(await onDisk(phones)).toHaveLength(0);
    expect(circles).toBe(0);
  });
});

describe('what got lost on the way', () => {
  it('comes with the next step of anybody', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await silently(() => walk(mum, 900));
    expect(await jars(kid)).toEqual([[0, 0]]);
    await walk(kid, 1);
    expect(await jars(mum, kid)).toEqual([
      [900, 0],
      [1, 900],
    ]);
  });

  it('a phone without a network fills the jar on Sunday and goes on on Monday: the others get their reward all the same', async () => {
    while (new Date(world.clock.now()).getUTCDay() !== 0) world.clock.advance(DAY);
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(mum, 3500);
    await walk(kid, 2000);
    world.clock.advance(pace(500));
    const sunday = kid.queue(onFoot(500));
    world.clock.advance(DAY);
    const monday = kid.queue([{ type: 'tick', activeMs: 0 }]);
    const { state } = await kid.ok('POST /v1/player/sync', { body: { rev: 0, commands: [...sunday, ...monday] } });
    expect(state!.quests.family[0]!.id).not.toBe(QUEST);
    await world.settled();
    expect([await rewards(mum), await rewards(kid)]).toEqual([1, 1]);
    const [first, second] = [await questsOf(mum), await questsOf(kid)];
    expect(first).toMatchObject({ familyNumber: second.familyNumber, familyWeek: thisWeek() });
    // Monday on the phone of the mother: nothing goes on a second time
    await send(mum, [{ type: 'tick', activeMs: 0 }]);
    await world.settled();
    expect(await questsOf(mum)).toMatchObject({ familyNumber: second.familyNumber, family: [{ progress: 0 }] });
    expect(await rewards(mum)).toBe(1);
  });
});

describe('who comes', () => {
  /** Somebody who has played without an account for a long time and was alone with it. */
  const guest = (): PlayerState => {
    const p = new Play({
      content: world.services.live.content,
      now: world.clock.now() - 2 * HOUR,
      id: 'guest-phone',
      profile: { ageBand: 'tween' },
    });
    p.set((s) => void (s.quests.familyNumber = 6));
    p.outside(true);
    p.walk(900);
    p.run({ type: 'outing.end' });
    p.set((s) => void (s.quests.family[0]!.progress = 2));
    return JSON.parse(JSON.stringify(p.state)) as PlayerState;
  };

  it('a new child and a second grown-up find the jar as it is', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(mum, 1200);
    await walk(kid, 500);
    const baby = await world.kid(mum);
    const dad = await world.parent({ familyCode: (await mum.ok('POST /v1/family/invite')).code });
    await world.settled();
    expect(await jars(baby, dad)).toEqual([
      [0, 1700],
      [0, 1700],
    ]);
    // they have never played, and still nobody has to begin again because of them
    expect(await jars(mum, kid)).toEqual([
      [1200, 500],
      [500, 1200],
    ]);
    await walk(baby, 300);
    expect(await jars(mum, kid, dad)).toEqual([
      [1200, 800],
      [500, 1500],
      [0, 2000],
    ]);
  });

  it('somebody who was quicker than the news gets no present for a quest that nobody did', async () => {
    const [mum] = (await family()) as [Phone];
    await walk(mum, 1200);
    let dad!: Phone;
    await silently(async () => {
      dad = await world.parent({ familyCode: (await mum.ok('POST /v1/family/invite')).code });
    });
    const { quests: alone } = await send(dad, [{ type: 'tick', activeMs: 0 }]);
    expect(alone.familyNumber).toBe(0);
    await world.settled();
    expect(await jars(mum, dad)).toEqual([
      [1200, 0],
      [0, 1200],
    ]);
    expect(await rewards(dad, alone.family[0]!.id)).toBe(0);
  });

  it('somebody with an old game leaves the own family quest behind, also when the news was late', async () => {
    const [mum] = (await family()) as [Phone];
    await walk(mum, 1200);
    let kid!: Phone;
    await silently(async () => {
      kid = await world.kid(mum);
    });
    expect((await questsOf(kid)).family).toEqual([]);
    const save = guest();
    const { state } = await kid.ok('POST /v1/player/import', { body: { state: save } });
    expect(state.quests.walk).toHaveLength(save.quests.walk.length);
    expect(state.quests.family).toEqual([]);
    await world.settled();
    expect(await jars(mum, kid)).toEqual([
      [1200, 0],
      [0, 1200],
    ]);
    expect(await rewards(mum)).toBe(0);
  });

  it('somebody whose own jar was full but still shut gets what was in it, and the family begins nothing anew', async () => {
    // the same quest as on the phone of the guest: a full jar of one child must not fill the one of everybody
    const same = guest().quests.family[0]!.id;
    const [mum] = (await family(0, same)) as [Phone];
    const goal = targetOf(guest().quests.family[0]!.objective);
    for (const [progress, claimed, paid] of [
      [goal, false, 1],
      [goal, true, 0],
      [goal - 1, false, 0],
    ] as const) {
      const kid = await world.kid(mum);
      const save = guest();
      Object.assign(save.quests.family[0]!, { progress, claimed });
      const { state } = await kid.ok('POST /v1/player/import', { body: { state: save } });
      expect(await rewards(kid, same)).toBe(paid);
      expect(state.wallet.buttons > save.wallet.buttons).toBe(paid === 1);
      await world.settled();
      expect(await jars(mum, kid)).toEqual([
        [0, 0],
        [0, 0],
      ]);
    }
    expect(await rewards(mum, same)).toBe(0);
    expect((await findMismatches(world.db)).mismatches).toEqual([]);
  });

  it('the first one with an old game brings the quest along, and the others join it', async () => {
    const mum = await world.parent();
    const early = await world.kid(mum);
    const save = guest();
    await mum.ok('POST /v1/player/import', { body: { state: save } });
    const late = await world.kid(mum);
    await world.settled();
    const { familyNumber, family: board } = save.quests;
    for (const kid of [early, late])
      expect(await questsOf(kid)).toMatchObject({
        familyNumber,
        family: [{ id: board[0]!.id, progress: 0, others: 2 }],
      });
  });
});

describe('who is away', () => {
  it('since a release without family quests: gets the jar like everybody, and stops it for nobody', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(mum, 300);
    await world.db.query(
      `UPDATE players SET state = jsonb_set(
         state #- '{quests,family}' #- '{quests,familyNumber}' #- '{quests,familyWeek}', '{schema}', '0') WHERE id = $1`,
      [kid.id],
    );
    expect(await mum.ok('GET /v1/family/quest')).toMatchObject({ progress: 300 });
    await walk(mum, 300);
    expect(await jars(mum, kid)).toEqual([
      [600, 0],
      [0, 600],
    ]);
  });

  it('hears the news, and the numbers of the last day stay deleted', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    const days = () => world.db.query('SELECT day, meters FROM player_days WHERE player_id = $1', [kid.id]);
    await walk(kid, 500);
    expect(await days()).toEqual([{ day: dayKey({ now: world.clock.now(), tz: 0 }), meters: 500 }]);
    // the mother goes on alone, and after 90 days the server forgets when the child was outside
    for (let month = 0; month < 4; month++) {
      world.clock.advance(23 * DAY);
      await send(mum, [{ type: 'tick', activeMs: 0 }]);
    }
    await removeOld(world.services.base);
    expect(await days()).toEqual([]);
    const [before] = await revisions([kid]);
    await walk(mum, 900);
    expect(await revisions([kid])).toEqual([before! + 1]);
    expect(await days()).toEqual([]);
  });
});

describe('who leaves', () => {
  it('takes the own share out of an open jar', async () => {
    const [mum, kid, other] = (await family(2)) as [Phone, Phone, Phone];
    const dad = await world.parent({ familyCode: (await mum.ok('POST /v1/family/invite')).code });
    await walk(mum, 1000);
    await walk(kid, 800);
    await walk(other, 700);
    await walk(dad, 600);
    await mum.ok('DELETE /v1/family/players/:id', { params: { id: other.id }, body: { password: mum.password } });
    await world.settled();
    expect(await jars(mum, kid, dad)).toEqual([
      [1000, 1400],
      [800, 1600],
      [600, 1800],
    ]);
    await dad.ok('DELETE /v1/account', { body: { password: dad.password } });
    world.clock.advance(15 * DAY);
    expect(await world.services.farewell.deleteDue()).toContain('1 single accounts');
    await world.settled();
    expect(await jars(mum, kid)).toEqual([
      [1000, 800],
      [800, 1000],
    ]);
  });

  it('takes nothing out of a full one', async () => {
    const [mum, kid, other] = (await family(2)) as [Phone, Phone, Phone];
    await walk(mum, 2000);
    await walk(kid, 1900);
    await walk(other, 2100);
    expect(await full(mum, kid, other)).toEqual([true, true, true]);
    const before = await revisions([mum, kid]);
    await mum.ok('DELETE /v1/family/players/:id', { params: { id: other.id }, body: { password: mum.password } });
    await world.settled();
    expect(await revisions([mum, kid])).toEqual(before);
    for (const phone of [mum, kid]) {
      await send(phone, [{ type: 'quest.claim', id: QUEST }]);
      expect(await rewards(phone)).toBe(1);
    }
  });
});

describe('GET /v1/family/quest', () => {
  it('says how full the jar is, in the language of whoever asks, and names nobody', async () => {
    const [mum, tall, small] = (await family(2)) as [Phone, Phone, Phone];
    await walk(tall, 1500.5);
    await walk(small, 300);
    const { title, text, rewards: grants } = rawContentIn('en').quests.find((q) => q.id === QUEST)!;
    const answer = await tall.ok('GET /v1/family/quest');
    // nothing more: what no screen may show does not travel to the phones of brothers and sisters
    expect(answer).toEqual({
      weekKey: thisWeek(),
      title,
      text,
      objective: { kind: 'walk', meters: GOAL },
      progress: 1800,
      rewards: grants,
    });
    expect(await mum.ok('GET /v1/family/quest')).toEqual(answer);

    await send(small, [{ type: 'profile.update', patch: { locale: 'es-MX' } }]);
    const spanish = rawContentIn('es').quests.find((q) => q.id === QUEST)!;
    expect(spanish.title).not.toBe(title);
    expect(await small.ok('GET /v1/family/quest')).toEqual({ ...answer, title: spanish.title, text: spanish.text });
    // a language that the game does not speak
    await send(small, [{ type: 'profile.update', patch: { locale: 'xx' } }]);
    expect(await small.ok('GET /v1/family/quest')).toEqual(answer);
  });

  it('never shows more than a full jar, and nothing about who has opened it', async () => {
    const [mum, kid] = (await family()) as [Phone, Phone];
    await walk(mum, 4000);
    await walk(kid, 3000);
    const answer = await mum.ok('GET /v1/family/quest');
    expect(answer).toMatchObject({ progress: GOAL });
    await send(kid, [{ type: 'quest.claim', id: QUEST }]);
    expect(await mum.ok('GET /v1/family/quest')).toEqual(answer);
  });

  it('is null when there is none, and when the game does not know it any more', async () => {
    const mum = await world.parent();
    const answer = await mum.call('GET /v1/family/quest');
    expect(answer).toMatchObject({ status: 200, body: null });
    expect(answer.headers['content-type']).toContain('application/json');
    await send(mum, [{ type: 'tick', activeMs: 0 }]);
    expect(await mum.ok('GET /v1/family/quest')).toMatchObject({ progress: 0 });
    await world.db.query(
      `UPDATE players SET state = jsonb_set(state, '{quests,family,0,id}', '"from-an-old-release"') WHERE id = $1`,
      [mum.id],
    );
    expect(await mum.ok('GET /v1/family/quest')).toBeNull();
    expect(await world.phone().call('GET /v1/family/quest')).toMatchObject({ status: 401 });
  });
});

it('content in another language is made once for every version of the live settings', async () => {
  const own = await startWorld();
  try {
    const { live } = own.services;
    expect(live.contentIn('en')).toBe(live.content);
    for (const unknown of ['xx', '', 'constructor']) expect(live.contentIn(unknown)).toBe(live.content);
    const spanish = live.contentIn('es');
    expect(spanish).not.toBe(live.content);
    expect(live.contentIn('es')).toBe(spanish);
    await live.save({ ...DEFAULT_LIVE, multipliers: { ...DEFAULT_LIVE.multipliers, xp: 2 } }, 'editor@example.com');
    const next = live.contentIn('es');
    expect(next.live).toEqual(live.config);
    expect(next.live.multipliers.xp).toBe(2);
    expect(next.questById.get(QUEST)!.title).toBe(spanish.questById.get(QUEST)!.title);
    expect(live.contentIn('en')).toBe(live.content);
  } finally {
    await own.close();
  }
});
