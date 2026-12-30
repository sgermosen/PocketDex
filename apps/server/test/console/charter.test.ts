/**
 * What our charter steers by (docs/ENGAGEMENT.md, E14): outings begun by two, outings that end at the campfire, the way for
 * each minute in front of the screen, and whether families still walk in their sixth week. Never about one of them.
 */
import type { AdminMetrics, Command } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import { expect, it } from 'vitest';
import { removeOld } from '../../src/jobs/cleaning.ts';
import { rollUpMetrics, rollUpOldDays } from '../../src/jobs/metrics.ts';
import { addDays, utcDay } from '../../src/lib/clock.ts';
import { AdminNumbers } from '../../src/services/numbers.ts';
import { befriend } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { nodded } from '../trades/support.ts';
import { play } from './played.ts';
import { office } from './support.ts';

const start = (together: boolean): Command => ({ type: 'outing.start', together });
const walk = (meters: number): Command => ({ type: 'walk', meters, ms: 5 * MINUTE, mode: 'steps', ring: 0 });
const campfire: Command = { type: 'outing.end' };
const look: Command = { type: 'tick', activeMs: 0 };

/** Somebody who may set out: with a first friend, and after a quarter of an hour in which to walk. */
async function walker(world: World): Promise<Phone> {
  const phone = await world.parent();
  world.clock.advance(15 * MINUTE);
  await phone.play({ type: 'starter.choose', speciesId: world.services.live.content.starters[0]! });
  return phone;
}
const outingsOf = (world: World, { id }: Phone) =>
  world.db.query('SELECT day, outings, ended, campfires, together FROM player_days WHERE player_id = $1 ORDER BY day', [
    id,
  ]);
/** What the job writes down all the time and what it does once a day, and then what the console shows of it. */
async function numbers({ services }: World): Promise<AdminMetrics> {
  await rollUpMetrics(services.base);
  await rollUpOldDays(services.base);
  return services.numbers.of(60);
}
const families = async (world: World, count: number): Promise<Phone[]> => {
  const all: Phone[] = [];
  while (all.length < count) all.push(await world.parent());
  return all;
};
const unknown = { together: null, campfire: null, metersPerMinute: null, metersPerMinuteBefore: null, weekSix: null };

it('an outing counts from 150 metres on, as one of two when two began it, and at the campfire when somebody went there', () =>
  office(async (world) => {
    const phone = await walker(world);
    const day = '2027-03-10';
    await phone.play(start(true), walk(149), campfire);
    expect(await outingsOf(world, phone)).toEqual([{ day, outings: 1, ended: 0, campfires: 0, together: 0 }]);
    world.clock.advance(5 * MINUTE);
    await phone.play(start(true), walk(150), campfire);
    expect(await outingsOf(world, phone)).toEqual([{ day, outings: 2, ended: 1, campfires: 1, together: 1 }]);
    // alone, and then the phone went into a pocket and nobody thought of the campfire
    world.clock.advance(5 * MINUTE);
    await phone.play(start(false), walk(400));
    world.clock.advance(4 * HOUR);
    await phone.play(look);
    expect(await outingsOf(world, phone)).toEqual([{ day, outings: 3, ended: 2, campfires: 1, together: 1 }]);
  }));

it('an outing counts once, also when the answer was lost and the phone sends the same moves again', () =>
  office(async (world) => {
    const phone = await walker(world);
    const { rev } = await phone.ok('GET /v1/player');
    const moves = phone.queue([start(true), walk(300), campfire]);
    const once = [{ day: '2027-03-10', outings: 1, ended: 1, campfires: 1, together: 1 }];
    expect((await phone.sync(rev, moves)).body.results.map((r) => r.ok)).toEqual([true, true, true]);
    expect(await outingsOf(world, phone)).toEqual(once);
    expect((await phone.sync(rev, moves)).status).toBe(200);
    // and once more with something new behind it
    expect((await phone.sync(rev, [...moves, ...phone.queue([look])])).status).toBe(200);
    expect(await outingsOf(world, phone)).toEqual(once);
  }));

it('an outing that ended by itself in the night belongs to the next day, and that alone is no day of play', () =>
  office(async (world) => {
    const phone = await walker(world);
    world.clock.advance(9 * HOUR);
    await phone.play(start(true), walk(600));
    world.clock.advance(14 * HOUR);
    await phone.play(look);
    expect(await outingsOf(world, phone)).toEqual([
      { day: '2027-03-10', outings: 1, ended: 0, campfires: 0, together: 0 },
      { day: '2027-03-11', outings: 0, ended: 1, campfires: 0, together: 1 },
    ]);
    const { days } = await numbers(world);
    expect(days.map((d) => [d.dayKey, d.activePlayers, d.activeFamilies])).toEqual([
      ['2027-03-10', 1, 1],
      ['2027-03-11', 0, 0],
    ]);
    // it was the outing of one family, so nobody hears how it ended
    expect(days[1]).toMatchObject({ ended: null, campfires: null, outingsTogether: null });
  }));

it('nothing is said about fewer than five families, neither for the month nor for a day', () =>
  office(async (world) => {
    const four = await families(world, 4);
    const today = utcDay(world.clock.now());
    const yesterday = addDays(today, -1);
    const usual = { meters: 1_000, minutes: 20, ended: 2, campfires: 1, together: 2 };
    // two of the same family are still one family
    for (const who of [...four, await world.kid(four[0]!)]) await play(world, who, yesterday, usual);
    const few = await numbers(world);
    expect(few.charter).toEqual(unknown);
    expect(few.days.find((d) => d.dayKey === yesterday)).toMatchObject({
      activePlayers: 5,
      activeFamilies: 4,
      kilometres: null,
      screenMinutes: null,
      ended: null,
      campfires: null,
      outingsTogether: null,
    });

    const fifth = await world.parent();
    await play(world, fifth, yesterday, { meters: 2_000, minutes: 25, ended: 1, campfires: 1 });
    // this day is not over yet
    for (const who of [...four, fifth]) await play(world, who, today, { minutes: 60, ended: 1 });
    const enough = await numbers(world);
    expect(enough.charter).toEqual({
      ...unknown,
      // ten and six of eleven. More digits would tell that there were eleven
      together: 0.91,
      campfire: 0.55,
      metersPerMinute: 56,
    });
    expect(enough.days.find((d) => d.dayKey === yesterday)).toMatchObject({
      activeFamilies: 5,
      kilometres: 7,
      screenMinutes: 125,
      ended: 11,
      campfires: 6,
      outingsTogether: 10,
    });
  }));

it('more minutes on the screen and the same way make the number worse', () =>
  office(async (world) => {
    const five = await families(world, 5);
    const today = utcDay(world.clock.now());
    for (const who of five) {
      // the last 28 full days, from the first to the last of them, and the 28 before
      await play(world, who, addDays(today, -1), { meters: 700, minutes: 20 });
      await play(world, who, addDays(today, -28), { meters: 300, minutes: 20 });
      await play(world, who, addDays(today, -29), { meters: 900, minutes: 15 });
      await play(world, who, addDays(today, -56), { meters: 100, minutes: 5 });
      await play(world, who, addDays(today, -57), { meters: 9_000, minutes: 1 });
    }
    const { charter } = await numbers(world);
    expect(charter).toMatchObject({ metersPerMinute: 25, metersPerMinuteBefore: 50 });
  }));

/** Families that began in one week. Days are counted from its Monday, and the job runs on each of these days. */
async function group(world: World, born: number[]) {
  const monday = '2027-03-15';
  const evening = (day: number): void => world.clock.set(Date.parse(`${addDays(monday, day)}T20:00:00Z`));
  const all: Array<{ phone: Phone; born: number }> = [];
  for (const day of born) {
    evening(day);
    all.push({ phone: await world.parent(), born: day });
    await rollUpMetrics(world.services.base);
  }
  return {
    monday,
    evening,
    all,
    /** On the last day of a week, which is another one for each family. */
    walks: (who: (typeof all)[number], week: number, meters: number) =>
      play(world, who.phone, addDays(monday, who.born + 7 * week - 1), { meters }),
    weeks: () =>
      world.db.query('SELECT began, week, families, walked, meters FROM metrics_weeks WHERE meters > 0 ORDER BY week'),
  };
}

it('week 6 is compared with week 2, and a family that has left walks nothing from then on', () =>
  office(async (world) => {
    const { base, farewell } = world.services;
    const { monday: began, evening, all, walks, weeks } = await group(world, [0, 1, 2, 3, 4, 6]);
    for (const who of all) {
      await walks(who, 1, 3_000);
      await walks(who, 2, 1_000);
    }
    evening(20);
    await rollUpMetrics(base);
    // in their week 4, while week 2 is still open for whoever began on the Sunday
    evening(22);
    for (const { phone } of all.slice(0, 2)) {
      const [row] = await world.db.query<{ family: string }>('SELECT family_id AS family FROM players WHERE id = $1', [
        phone.id,
      ]);
      await world.db.tx((t) => farewell.eraseFamily(t, row!.family));
    }
    for (const who of all.slice(2)) await walks(who, 6, 600);
    evening(23);
    expect((await numbers(world)).charter.weekSix).toBeNull();
    evening(47);
    // for whoever began on the Sunday it is not over yet
    expect((await numbers(world)).charter.weekSix).toBeNull();
    evening(48);
    expect((await numbers(world)).charter.weekSix).toEqual({ share: 2_400 / 6_000, families: 6 });
    const added = [
      { began, week: 1, families: 6, walked: 6, meters: 18_000 },
      { began, week: 2, families: 6, walked: 6, meters: 6_000 },
      { began, week: 6, families: 6, walked: 4, meters: 2_400 },
    ];
    expect(await weeks()).toEqual(added);

    // twelve weeks later they are no news any more, and what was added up stays when nobody can count it again
    evening(84);
    expect((await numbers(world)).charter.weekSix).toEqual({ share: 0.4, families: 6 });
    evening(85);
    expect((await numbers(world)).charter.weekSix).toBeNull();
    evening(150);
    await removeOld(base);
    expect((await numbers(world)).charter.weekSix).toBeNull();
    expect(await weeks()).toEqual(added);
  }));

it('week 6 says nothing when only four families walked, however many began', () =>
  office(async (world) => {
    const { evening, all, walks, weeks } = await group(world, [0, 0, 3, 5, 6]);
    for (const who of all.slice(0, 4)) for (const week of [2, 6]) await walks(who, week, 1_000);
    evening(48);
    expect((await numbers(world)).charter.weekSix).toBeNull();
    expect(await weeks()).toMatchObject([
      { week: 2, families: 5, walked: 4, meters: 4_000 },
      { week: 6, families: 5, walked: 4, meters: 4_000 },
    ]);
    // the phone of the fifth comes back from a month without network
    await walks(all[4]!, 2, 1_000);
    await rollUpMetrics(world.services.base);
    expect((await world.services.numbers.of(1)).charter.weekSix).toBeNull();
    expect((await numbers(world)).charter.weekSix).toEqual({ share: 4 / 5, families: 5 });
  }));

it('a week begins with the day of each family, also where that day is still yesterday', () =>
  office(async (world) => {
    const { monday, evening, all, weeks } = await group(world, [6]);
    const meters = [100, 200, 400, 800, 1_600];
    for (const [i, day] of [-1, 6, 7, 13, 14].entries())
      await play(world, all[0]!.phone, addDays(monday, 6 + day), { meters: meters[i]! });
    evening(21);
    await numbers(world);
    expect((await weeks()).map((w) => [w.week, w.meters])).toEqual([
      [1, 300],
      [2, 1_200],
      [3, 1_600],
    ]);
  }));

it('days from before anybody counted outings still open the page', () =>
  office(async (world) => {
    const { phone } = await colleague(world, 'viewer');
    const day = addDays(utcDay(world.clock.now()), -3);
    await world.db.query(
      `INSERT INTO metrics_days (day, active_players, active_families, together_families, new_families, meters, purified, talks, trades, revenue_cents, species, updated_at)
       VALUES ($1, 40, 20, 10, 3, 90000, 50, 20, 1, 499, '{}', 0)`,
      [day],
    );
    const { days, charter } = await phone.ok('GET /admin/api/metrics');
    expect(days[0]).toMatchObject({ dayKey: day, activeFamilies: 20, kilometres: 90 });
    expect(days[0]).toMatchObject({ screenMinutes: 0, ended: 0, campfires: 0, outingsTogether: 0 });
    expect(charter).toEqual(unknown);
  }));

it('children can be left out of all sums with one line', () =>
  office(async (world) => {
    const { base, live } = world.services;
    const today = utcDay(world.clock.now());
    const parents = await families(world, 5);
    const kids: Phone[] = [];
    for (const parent of parents) {
      kids.push(await world.kid(parent));
      await play(world, parent, today, { meters: 500, purified: 1, talks: 1, species: { soxolo: 1 } });
      await play(world, kids.at(-1)!, today, { meters: 1_000, purified: 2, talks: 2, species: { soxolo: 2 } });
    }
    const [one, two] = parents as [Phone, Phone];
    await befriend(world, one, two);
    await nodded(world, one, two);
    // the same between a child and a grown-up
    await world.db.query(
      `INSERT INTO trades
       SELECT (jsonb_populate_record(t, jsonb_build_object('id', gen_random_uuid(), 'from_id', $1::TEXT))).* FROM trades t`,
      [kids[2]!.id],
    );
    const seen = async (numbers: AdminNumbers) => {
      const { days, totals, playedTogetherShare, topSpecies } = await numbers.of(1);
      const { activePlayers, kilometres, purified, talks, trades } = days[0]!;
      const [weeks] = await world.db.query('SELECT walked, meters FROM metrics_weeks WHERE week = 1');
      const day = { activePlayers, kilometres, purified, talks, trades };
      return { ...day, players: totals.players, playedTogetherShare, helped: topSpecies?.[0]?.count, weeks };
    };
    await rollUpMetrics(base, ['adult']);
    expect(await seen(new AdminNumbers(base, live, ['adult']))).toEqual({
      activePlayers: 5,
      kilometres: 2.5,
      purified: 5,
      talks: 5,
      trades: 1,
      players: 5,
      playedTogetherShare: 0,
      helped: 5,
      weeks: { walked: 5, meters: 2_500 },
    });
    await rollUpMetrics(base);
    expect(await seen(world.services.numbers)).toEqual({
      activePlayers: 10,
      kilometres: 7.5,
      purified: 15,
      talks: 15,
      trades: 2,
      players: 10,
      playedTogetherShare: 1,
      helped: 15,
      weeks: { walked: 5, meters: 7_500 },
    });
    // the way of a family is told when the day is over
    world.clock.advance(DAY);
    const perFamily = async (numbers: AdminNumbers) => (await numbers.of(1)).kilometresPerFamily;
    expect(await perFamily(new AdminNumbers(base, live, ['adult']))).toBe(0.5);
    expect(await perFamily(world.services.numbers)).toBe(1.5);
  }));

it('a trade is no day of play, for neither of the two', () =>
  office(async (world) => {
    const [mia, tom] = [await world.parent(), await world.parent()];
    await befriend(world, mia, tom);
    await nodded(world, mia, tom);
    expect(await world.db.query('SELECT day FROM player_days')).toEqual([]);
    expect((await numbers(world)).days.at(-1)).toMatchObject({ activePlayers: 0, activeFamilies: 0 });
    // it is counted. But nobody is told about a trade on a day on which nobody else was out
    expect(await world.db.query('SELECT trades FROM metrics_days WHERE trades > 0')).toEqual([{ trades: 1 }]);
    expect((await numbers(world)).days.at(-1)).toMatchObject({ trades: null });
  }));
