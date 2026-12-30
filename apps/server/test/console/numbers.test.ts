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

describe('the numbers of two families', () => {
  const first = utcDay(START);
  const day = (n: number): string => addDays(first, n);
  let world: World;
  let viewer: Colleague;
  let ana: Phone;
  let bo: Phone;
  let cleo: Phone;
  let dan: Phone;
  let cents: number;
  /** 20:00 on the n-th day. */
  const evening = (n: number): void => world.clock.set(START + n * DAY + 11 * HOUR);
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
      totals: { players: 0, families: 0, kilometres: 0, purified: 0, revenueCents: 0 },
      playedTogetherShare: null,
      charter: { together: null, campfire: null, metersPerMinute: null, metersPerMinuteBefore: null, weekSix: null },
      topSpecies: [],
      rarity: Object.fromEntries(RARITIES.map((rarity) => [rarity, 0])),
    });
  });

  it('begin on the first day on which somebody joined, have no gap, and end today', async () => {
    // one evening for the account, and the first walk on the next day
    evening(1);
    ana = await buyer(world);
    evening(2);
    bo = await world.kid(ana);
    const passes = pass(world);
    cents = passes.cents;
    await buy(world, ana, passes.id);
    await play(world, ana, day(2), { meters: 1_250, purified: 3, talks: 2, species: { [common]: 2, [rare]: 1 } });
    await play(world, bo, day(2), { meters: 800, purified: 1, species: { [common]: 1, 'from-a-newer-server': 9 } });
    await numbers();
    evening(4);
    cleo = await world.parent();
    dan = await world.kid(cleo);
    await play(world, cleo, day(4), { meters: 5_040, purified: 2, species: { [second]: 2 } });
    evening(5);
    await play(world, dan, day(5), { meters: 60, talks: 1 });
    // far in the east the next morning has begun
    await play(world, bo, day(6), { meters: 1_000, purified: 1, species: { [rare]: 1 } });
    await numbers();
    // as if the server had been away for a whole day and longer
    await world.db.query('DELETE FROM metrics_days WHERE day = $1', [day(3)]);
    const { days, totals } = await viewer.phone.ok('GET /admin/api/metrics');
    expect(days).toEqual([
      { ...nothing, dayKey: day(1), newFamilies: 1, trades: 0, revenueCents: 0 },
      {
        dayKey: day(2),
        activePlayers: 2,
        activeFamilies: 1,
        newFamilies: 0,
        kilometres: 2.1,
        ...noOutings,
        purified: 4,
        talks: 2,
        trades: 0,
        revenueCents: cents,
      },
      { ...nothing, dayKey: day(3), trades: 0, revenueCents: 0 },
      {
        dayKey: day(4),
        activePlayers: 1,
        activeFamilies: 1,
        newFamilies: 1,
        kilometres: 5,
        ...noOutings,
        purified: 2,
        talks: 0,
        trades: 0,
        revenueCents: 0,
      },
      {
        dayKey: day(5),
        activePlayers: 1,
        activeFamilies: 1,
        newFamilies: 0,
        kilometres: 0.1,
        ...noOutings,
        purified: 0,
        talks: 1,
        trades: 0,
        revenueCents: 0,
      },
    ]);
    // everything that was ever added up, also what is not in the picture yet
    expect(totals).toEqual({ players: 4, families: 2, kilometres: 8.2, purified: 7, revenueCents: cents });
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
      // the same number: by name, so that they do not jump
      ...[
        { speciesId: rare, count: 2 },
        { speciesId: second, count: 2 },
      ].sort((a, b) => (a.speciesId < b.speciesId ? -1 : 1)),
    ]);
    expect(rarity).toEqual({ ...Object.fromEntries(RARITIES.map((r) => [r, 0])), common: 5, rare: 2 });
  });

  it('say how many families go out together: big and small on the same day', async () => {
    const share = async () => (await numbers()).playedTogetherShare;
    // of two families nobody hears anything, and of four neither
    expect(await share()).toBeNull();
    const [last, ...others] = [await world.parent(), await world.parent(), await world.parent(), await world.parent()];
    for (const who of others) await play(world, who, day(5), { meters: 10 });
    await play(world, last!, day(5), { ended: 1 });
    // she has only opened the game, so that a walk of yesterday came to its end
    expect(await share()).toBe(1 / 5);
    await play(world, last!, day(4), { meters: 10 });
    // Ana and Bo on the third day. Cleo and Dan both played, but not on the same day
    expect(await share()).toBe(1 / 6);
    await play(world, cleo, day(5), { meters: 10 });
    expect(await share()).toBe(2 / 6);
    // two children are not enough, and neither is a grown-up whose walk of yesterday ends
    evening(9);
    await play(world, dan, day(9), { talks: 1 });
    await play(world, await world.kid(cleo), day(9), { talks: 1 });
    await play(world, cleo, day(9), { ended: 1 });
    // the last seven days are 3 to 9: Bo alone, and Cleo with Dan
    expect(await share()).toBe(1 / 6);
    evening(11);
    for (const who of [last!, ...others]) await play(world, who, day(11), { meters: 10 });
    expect(await share()).toBe(1 / 6);
    evening(12);
    // now they are 6 to 12: Bo alone on one, two children on another
    expect(await share()).toBe(0);
    evening(30);
    expect(await share()).toBeNull();
  });

  it('keep what a family has done when it leaves, although the job adds up the same days again', async () => {
    evening(6);
    // the other family met the same creature on the day of Bo's last walk, so of this day only a part goes away
    await play(world, dan, day(6), { meters: 500, purified: 2, talks: 1, species: { [rare]: 2 } });
    const before = await numbers(400);
    expect(before.days.at(-1)).toMatchObject({ activePlayers: 2, activeFamilies: 2, kilometres: 1.5, purified: 3 });
    expect(before.topSpecies[0]).toEqual({ speciesId: rare, count: 4 });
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
    expect([before.playedTogetherShare, after.playedTogetherShare]).toEqual([2 / 6, 1 / 5]);
  });
});

it('list ten creatures and no more', () =>
  office(async (world) => {
    const parent = await world.parent();
    const { phone } = await colleague(world, 'viewer');
    const species = Object.fromEntries(rawContent.species.slice(0, 25).map(({ id }, i) => [id, 100 - i]));
    await play(world, parent, utcDay(START), { species });
    await rollUpMetrics(world.services.base);
    const { topSpecies, rarity } = await phone.ok('GET /admin/api/metrics');
    expect(topSpecies).toEqual(
      Object.entries(species)
        .slice(0, 10)
        .map(([speciesId, count]) => ({ speciesId, count })),
    );
    // but every one of them counts for how rare they are
    const all = Object.values(species).reduce((sum, count) => sum + count, 0);
    expect(Object.values(rarity).reduce((sum, count) => sum + count, 0)).toBe(all);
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
