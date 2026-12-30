/** The numbers on the overview: what they count, and that nobody disappears from them who has once been counted. */
import { rawContent } from '@game/content';
import type { AdminMetrics } from '@game/core';
import { DAY, HOUR, RARITIES } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rollUpMetrics } from '../../src/jobs/metrics.ts';
import { addDays, utcDay } from '../../src/lib/clock.ts';
import { buy, buyer, pass } from '../shop/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { START, startWorld } from '../support/world.ts';
import { play } from './played.ts';
import { office } from './support.ts';

/** What is counted for the charter has tests of its own: charter.test.ts. */
const noOutings = { screenMinutes: 0, ended: 0, campfires: 0, outingsTogether: 0 };
const nothing = {
  activePlayers: 0,
  activeFamilies: 0,
  newFamilies: 0,
  kilometres: 0,
  purified: 0,
  talks: 0,
  ...noOutings,
};

const first = utcDay(START);
const day = (n: number): string => addDays(first, n);
/** 20:00 on the n-th day. */
const evening = ({ clock }: World, n: number): void => clock.set(START + n * DAY + 11 * HOUR);
const parents = async (world: World, count: number): Promise<Phone[]> => {
  const all: Phone[] = [];
  while (all.length < count) all.push(await world.parent());
  return all;
};

describe('the numbers of two families, and of four who only talk', () => {
  let world: World;
  let viewer: Colleague;
  let ana: Phone;
  let bo: Phone;
  let cleo: Phone;
  let dan: Phone;
  let cents: number;
  let four: Phone[];
  /** About fewer than five families nobody would hear what they did. So these four are always there as well. */
  const talk = async (n: number): Promise<void> => {
    for (const who of four) await play(world, who, day(n), { talks: 1 });
  };
  const numbers = async (days?: number): Promise<AdminMetrics> => {
    await rollUpMetrics(world.services.base);
    // a session of the console lasts a working day
    await world.db.query('UPDATE staff_sessions SET expires_at = $1', [world.clock.now() + HOUR]);
    return viewer.phone.ok('GET /admin/api/metrics', days === undefined ? {} : { query: { days: String(days) } });
  };
  const [common, second, rare] = (['common', 'common', 'rare'] as const).map(
    (rarity, i) => rawContent.species.filter((s) => s.rarity === rarity)[i]!.id,
  ) as [string, string, string];

  beforeAll(async () => {
    world = await startWorld();
    viewer = await colleague(world, 'viewer');
  });
  afterAll(() => world?.close());

  it('are zero for one day while nobody is there', async () => {
    expect(await numbers()).toEqual({
      days: [{ ...nothing, dayKey: first, trades: 0, revenueCents: 0 }],
      totals: { players: 0, families: 0, kilometres: 0, purified: 0, revenueCents: 0, daysLeftOut: 0 },
      playedTogetherShare: null,
      kilometresPerFamily: null,
      charter: { together: null, campfire: null, metersPerMinute: null, metersPerMinuteBefore: null, weekSix: null },
      topSpecies: [],
      rarity: Object.fromEntries(RARITIES.map((rarity) => [rarity, 0])),
    });
  });

  it('begin on the first day on which somebody joined, have no gap, and end today', async () => {
    // one evening for the account, and the first walk on the next day
    evening(world, 1);
    ana = await buyer(world);
    four = await parents(world, 4);
    evening(world, 2);
    bo = await world.kid(ana);
    const passes = pass(world);
    cents = passes.cents;
    await buy(world, ana, passes.id);
    await play(world, ana, day(2), { meters: 1_250, purified: 3, talks: 2, species: { [common]: 2, [rare]: 1 } });
    await play(world, bo, day(2), { meters: 800, purified: 1, species: { [common]: 1, 'from-a-newer-server': 9 } });
    await talk(2);
    await numbers();
    evening(world, 4);
    cleo = await world.parent();
    dan = await world.kid(cleo);
    await play(world, cleo, day(4), { meters: 5_040, purified: 2, species: { [second]: 2 } });
    await talk(4);
    evening(world, 5);
    await play(world, dan, day(5), { meters: 60, talks: 1 });
    await talk(5);
    // far in the east the next morning has begun
    await play(world, bo, day(6), { meters: 1_000, purified: 1, species: { [rare]: 1 } });
    await numbers();
    // as if the server had been away for a whole day and longer
    await world.db.query('DELETE FROM metrics_days WHERE day = $1', [day(3)]);
    const { days, totals } = await viewer.phone.ok('GET /admin/api/metrics');
    expect(days).toEqual([
      { ...nothing, dayKey: day(1), newFamilies: 5, trades: 0, revenueCents: 0 },
      {
        dayKey: day(2),
        activePlayers: 6,
        activeFamilies: 5,
        newFamilies: 0,
        kilometres: 2.1,
        ...noOutings,
        purified: 4,
        talks: 6,
        trades: 0,
        revenueCents: cents,
      },
      { ...nothing, dayKey: day(3), trades: 0, revenueCents: 0 },
      {
        dayKey: day(4),
        activePlayers: 5,
        activeFamilies: 5,
        newFamilies: 1,
        kilometres: 5,
        ...noOutings,
        purified: 2,
        talks: 4,
        trades: 0,
        revenueCents: 0,
      },
      {
        dayKey: day(5),
        activePlayers: 5,
        activeFamilies: 5,
        newFamilies: 0,
        kilometres: 0.1,
        ...noOutings,
        purified: 0,
        talks: 5,
        trades: 0,
        revenueCents: 0,
      },
    ]);
    // tomorrow has only Bo so far, and what a single family does stands nowhere
    expect(totals).toEqual({
      players: 8,
      families: 6,
      kilometres: 7.2,
      purified: 6,
      revenueCents: cents,
      daysLeftOut: 1,
    });
  });

  it('are as many as somebody asks for', async () => {
    const keys = async (days?: number) => (await numbers(days)).days.map((d) => d.dayKey);
    expect(await keys(1)).toEqual([day(5)]);
    expect(await keys(2)).toEqual([day(4), day(5)]);
    expect(await keys(400)).toEqual([1, 2, 3, 4, 5].map(day));
    expect(await keys()).toEqual([1, 2, 3, 4, 5].map(day));
  });

  it('know the creatures that were helped most often, and how rare they are', async () => {
    const { topSpecies, rarity } = await numbers();
    expect(topSpecies).toEqual([
      { speciesId: common, count: 3 },
      { speciesId: second, count: 2 },
      { speciesId: rare, count: 1 },
    ]);
    expect(rarity).toEqual({ ...Object.fromEntries(RARITIES.map((r) => [r, 0])), common: 5, rare: 1 });
  });

  it('keep what a family has done when it leaves, although the job adds up the same days again', async () => {
    evening(world, 6);
    // the other family met the same creature on the day of Bo's last walk, so of this day only a part goes away
    await play(world, dan, day(6), { meters: 500, purified: 2, talks: 1, species: { [rare]: 2 } });
    await talk(6);
    const before = await numbers(400);
    expect(before.days.at(-1)).toMatchObject({ activePlayers: 6, activeFamilies: 6, kilometres: 1.5, purified: 3 });
    expect(before.topSpecies![0]).toEqual({ speciesId: rare, count: 4 });
    const [family] = await world.db.query<{ family_id: string }>('SELECT family_id FROM players WHERE id = $1', [
      ana.id,
    ]);
    await world.db.tx((t) => world.services.farewell.eraseFamily(t, family!.family_id));
    const after = await numbers(400);
    const { players, families } = before.totals;
    expect(after.totals).toEqual({ ...before.totals, players: players - 2, families: families - 1 });
    expect(after.days).toEqual(before.days);
    expect(after.topSpecies).toEqual(before.topSpecies);
    expect(after.rarity).toEqual(before.rarity);
    // who is not here any more goes out with nobody
    expect([before.playedTogetherShare, after.playedTogetherShare]).toEqual([0.17, 0]);
  });
});

it('say how many families go out together: big and small on the same day', () =>
  office(async (world) => {
    const [ana, cleo] = (await parents(world, 2)) as [Phone, Phone];
    const [bo, dan] = [await world.kid(ana), await world.kid(cleo)];
    const share = async (n: number) => {
      evening(world, n);
      return (await world.services.numbers.of(1)).playedTogetherShare;
    };
    await play(world, ana, day(2), { meters: 1_250 });
    await play(world, bo, day(2), { talks: 1 });
    await play(world, cleo, day(4), { purified: 1 });
    await play(world, dan, day(5), { minutes: 1 });
    await play(world, bo, day(6), { meters: 1_000 });
    // of two families nobody hears anything, and of four neither
    expect(await share(5)).toBeNull();
    const [last, ...others] = (await parents(world, 4)) as [Phone, ...Phone[]];
    for (const who of others) await play(world, who, day(5), { meters: 10 });
    await play(world, last, day(5), { ended: 1 });
    // she has only opened the game, so that a walk of yesterday came to its end
    expect(await share(5)).toBe(1 / 5);
    await play(world, last, day(4), { meters: 10 });
    // Ana and Bo on the third day. Cleo and Dan both played, but not on the same day
    expect(await share(5)).toBe(0.17);
    await play(world, cleo, day(5), { meters: 10 });
    expect(await share(5)).toBe(0.33);
    // two children are not enough, and neither is a grown-up whose walk of yesterday ends
    evening(world, 9);
    await play(world, dan, day(9), { talks: 1 });
    await play(world, await world.kid(cleo), day(9), { talks: 1 });
    await play(world, cleo, day(9), { ended: 1 });
    // the last seven days are 3 to 9: Bo alone, and Cleo with Dan
    expect(await share(9)).toBe(0.17);
    for (const who of [last, ...others]) await play(world, who, day(11), { meters: 10 });
    expect(await share(11)).toBe(0.17);
    // now they are 6 to 12: Bo alone on one, two children on another
    expect(await share(12)).toBe(0);
    expect(await share(30)).toBeNull();
  }));

it('say how far a family walks in a week, all of its people and all of its days together', () =>
  office(async (world) => {
    const [ana, cleo, last, ...others] = (await parents(world, 6)) as [Phone, Phone, Phone, ...Phone[]];
    const bo = await world.kid(ana);
    const perFamily = async (n: number) => {
      evening(world, n);
      return (await world.services.numbers.of(1)).kilometresPerFamily;
    };
    await play(world, ana, day(1), { meters: 2_000 });
    await play(world, bo, day(1), { meters: 1_000 });
    await play(world, ana, day(4), { meters: 3_000 });
    await play(world, cleo, day(5), { meters: 1_000 });
    for (const who of others) await play(world, who, day(7), { meters: 1_000 });
    // she has only opened the game, so she was not out
    await play(world, last, day(6), { ended: 1 });
    // ten kilometres of five families. The day that is still running does not count
    await play(world, ana, day(8), { meters: 90_000 });
    expect(await perFamily(8)).toBe(2);
    // the first of the seven days is gone, and the long one is over
    expect(await perFamily(9)).toBe(19.4);
    // Ana and the three others: only four
    expect(await perFamily(13)).toBeNull();
  }));

it('say of fewer than five families how many they are and what was paid, and nothing about what they did', () =>
  office(async (world) => {
    const { services } = world;
    const numbers = async (): Promise<AdminMetrics> => {
      await rollUpMetrics(services.base);
      return services.numbers.of(3);
    };
    const four = [await buyer(world), ...(await parents(world, 3))];
    const { id, cents } = pass(world);
    await buy(world, four[0]!, id);
    const [soxolo] = rawContent.species;
    const usual = { meters: 1_000, minutes: 20, purified: 2, talks: 1, ended: 1, species: { [soxolo!.id]: 2 } };
    for (const who of four) await play(world, who, day(0), usual);
    const secret = {
      kilometres: null,
      screenMinutes: null,
      ended: null,
      campfires: null,
      outingsTogether: null,
      purified: null,
      talks: null,
      trades: null,
    };
    const quiet = {
      dayKey: day(0),
      activePlayers: 4,
      activeFamilies: 4,
      newFamilies: 4,
      revenueCents: cents,
      ...secret,
    };
    expect(await numbers()).toMatchObject({
      days: [quiet],
      totals: { players: 4, families: 4, revenueCents: cents, kilometres: null, purified: null, daysLeftOut: 1 },
      topSpecies: null,
      rarity: null,
    });

    // a fifth family alone on the next day: whoever knows what the four did would know everything about it
    evening(world, 1);
    const fifth = await world.parent();
    await play(world, fifth, day(1), usual);
    const alone = await numbers();
    expect(alone.days).toEqual([
      quiet,
      { dayKey: day(1), activePlayers: 1, activeFamilies: 1, newFamilies: 1, revenueCents: 0, ...secret },
    ]);
    expect(alone.totals).toMatchObject({ families: 5, kilometres: null, purified: null, daysLeftOut: 2 });
    expect([alone.topSpecies, alone.rarity]).toEqual([null, null]);

    // all five on the same day. What was silent stays silent
    evening(world, 2);
    for (const who of [...four, fifth]) await play(world, who, day(2), usual);
    const group = await numbers();
    expect(group.days).toMatchObject([quiet, { dayKey: day(1), ...secret }, { kilometres: 5, purified: 10, talks: 5 }]);
    // and is in no other number either
    const since = { kilometres: 5, purified: 10, daysLeftOut: 2 };
    expect(group.totals).toMatchObject(since);
    expect(group.topSpecies).toEqual([{ speciesId: soxolo!.id, count: 10 }]);
    expect(group.rarity).toMatchObject({ [soxolo!.rarity]: 10 });

    // the fifth family alone once more: who compares this evening with the one before learns nothing about it
    evening(world, 3);
    await play(world, fifth, day(3), usual);
    const next = await numbers();
    expect(next.totals).toEqual({ ...group.totals, daysLeftOut: 3 });
    expect([next.topSpecies, next.rarity]).toEqual([group.topSpecies, group.rarity]);
  }));

it('put the creatures that were helped equally often in the order of their names, so that they do not jump', () =>
  office(async (world) => {
    const five = await parents(world, 5);
    const ids = rawContent.species.slice(0, 5).map(({ id }) => id);
    for (const [i, who] of five.entries()) await play(world, who, day(0), { purified: 1, species: { [ids[i]!]: 1 } });
    await rollUpMetrics(world.services.base);
    const { topSpecies } = await world.services.numbers.of(1);
    expect(topSpecies).toEqual(ids.sort().map((speciesId) => ({ speciesId, count: 1 })));
  }));

it('list ten creatures and no more', () =>
  office(async (world) => {
    const [parent, ...others] = await parents(world, 5);
    const { phone } = await colleague(world, 'viewer');
    const species = Object.fromEntries(rawContent.species.slice(0, 25).map(({ id }, i) => [id, 100 - i]));
    await play(world, parent!, day(0), { purified: 1, species });
    for (const who of others) await play(world, who, day(0), { talks: 1 });
    await rollUpMetrics(world.services.base);
    const { topSpecies, rarity } = await phone.ok('GET /admin/api/metrics');
    expect(topSpecies).toEqual(
      Object.entries(species)
        .slice(0, 10)
        .map(([speciesId, count]) => ({ speciesId, count })),
    );
    // but every one of them counts for how rare they are
    const all = Object.values(species).reduce((sum, count) => sum + count, 0);
    expect(Object.values(rarity!).reduce((sum, count) => sum + count, 0)).toBe(all);
  }));

it('want a whole number of days from 1 to 400', () =>
  office(async (world) => {
    const { phone } = await colleague(world, 'viewer');
    const ask = (query: string) => phone.send('GET', `/admin/api/metrics${query}`);
    for (const query of ['', '?days=1', '?days=400']) expect((await ask(query)).status, query).toBe(200);
    const wrong = ['0', '-1', '401', '1.5', '', 'x', '1e2', '%207', '007', '0x10', '9'.repeat(30), '1&days=2'];
    for (const days of wrong) expect(await ask(`?days=${days}`), days).toMatchObject({ status: 400, error: 'invalid' });
    expect(await ask('?since=2027-01-01')).toMatchObject({ status: 400, error: 'invalid' });
  }));
