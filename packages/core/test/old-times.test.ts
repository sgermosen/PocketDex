/** After three months a saved game says on which day something was, and not at what hour a child was playing. */
import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../src/index.ts';
import {
  BALANCE,
  DAY,
  dayKey,
  execute,
  HOUR,
  isWaiting,
  MINUTE,
  Rng,
  spawnWindow,
  wildAt,
  withoutOldTimes,
} from '../src/index.ts';
import { Play, WEDNESDAY } from './support/play.ts';
import { later, likelyCommand } from './support/random-play.ts';
import { toy } from './support/toy-content.ts';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const MONTHS = BALANCE.limits.exactTimesDays;
const TEN_YEARS = BALANCE.spawn.waitDays * DAY;
const helper = { until: 0, left: 5 * MINUTE };

type Place = [put: (s: PlayerState, time: number) => void, read: (s: PlayerState) => number | undefined];
const visitor = (bornAt: number) => ({
  id: 'p1',
  speciesId: 'comet',
  kind: 'trail' as const,
  ring: 0 as const,
  prismatic: false,
  size: 'normal' as const,
  placeSeed: 1,
  bornAt,
  expiresAt: bornAt + TEN_YEARS,
});
const trail = (expiresAt: number) => ({
  id: 't1',
  speciesId: 'pond',
  prismatic: false,
  size: 'big' as const,
  ring: 1 as const,
  metersLeft: 90,
  mistShare: 0.4,
  expiresAt,
});

/** Everything in a saved game that is over and tells a time. */
const PLACES: Record<string, Place> = {
  'the meeting of a friend': [
    (s, time) => void (Object.values(s.creatures)[0]!.metAt = time),
    (s) => Object.values(s.creatures)[0]!.metAt,
  ],
  'a new page of the album': [(s, time) => void (s.album['cozy']!.firstAt = time), (s) => s.album['cozy']!.firstAt!],
  'a globe that was cleared': [
    (s, time) => void (s.realms['meadow']!.clearedAt = time),
    (s) => s.realms['meadow']!.clearedAt!,
  ],
  'a seed in its pot': [
    (s, time) =>
      void (s.pots[0]!.seed = { speciesId: 'kite', pool: ['kite'], meters: 900, walked: 0, plantedAt: time }),
    (s) => s.pots[0]!.seed!.plantedAt,
  ],
  'the first friend': [(s, time) => void (s.flags['starter'] = time), (s) => s.flags['starter']],
  'the last look into the album': [(s, time) => void (s.flags['ui:album'] = time), (s) => s.flags['ui:album']],
  'the beginning of the game': [(s, time) => void (s.createdAt = time), (s) => s.createdAt],
  'a visitor who waits': [(s, time) => void (s.personal = [visitor(time)]), (s) => s.personal[0]!.bornAt],
  'the end of its time': [
    (s, time) => void (s.personal = [visitor(time)]),
    (s) => s.personal[0]!.expiresAt - TEN_YEARS,
  ],
  'a trail': [(s, time) => void (s.trails = [trail(time + TEN_YEARS)]), (s) => s.trails[0]!.expiresAt - TEN_YEARS],
  'a boost that rests': [
    (s, time) => void (s.boosts = [{ ...helper, stat: 'hearts', multiplier: 2, until: time }]),
    (s) => s.boosts[0]!.until,
  ],
  'a chime that rests': [
    (s, time) => void (s.chime = { ...helper, everyMeters: 90, metersToNext: 9, until: time }),
    (s) => s.chime!.until,
  ],
  'a looking glass that rests': [
    (s, time) => void (s.finder = { ...helper, radiusM: 340, until: time }),
    (s) => s.finder!.until,
  ],
};

describe('what is over', () => {
  const [exact, tz] = [Date.parse('2026-10-14T21:41:07.123Z'), 120];
  /** The day in the calendar of the family. */
  const noon = Date.parse('2026-10-14T12:00:00Z');
  const playing = (put: Place[0]): Play => {
    const p = new Play({ now: exact, tz, guest: false });
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    return p.set((s) => put(s, exact));
  };

  it.each(Object.entries(PLACES))('%s keeps its hour for three months and then only its day', (_, [put, read]) => {
    // somebody who plays: the rules do it on the first visit of a day
    const p = playing(put);
    p.wait((MONTHS - 1) * DAY).tick();
    expect(read(p.state)).toBe(exact);
    p.wait(2 * DAY).tick();
    expect(read(p.state)).toBe(noon);
    p.tz = -600;
    p.wait(3 * DAY).tick();
    expect(read(p.state), 'and stays the same, wherever the family travels').toBe(noon);
    // somebody who stays away: the server asks for it
    const { state } = playing(put);
    expect(read(withoutOldTimes(state, { now: exact + (MONTHS - 1) * DAY, tz }))).toBe(exact);
    expect(read(withoutOldTimes(state, { now: exact + (MONTHS + 1) * DAY, tz }))).toBe(noon);
  });

  it('small numbers are no times', () => {
    const p = playing((s) => Object.assign(s.flags, { 'seen:a': 1, 'ui:way': 0, 'tip:b': 86_400_000 }));
    const { flags } = p.state;
    p.wait((MONTHS + 1) * DAY).tick();
    expect(p.state.flags).toMatchObject({ 'seen:a': 1, 'ui:way': 0, 'tip:b': 86_400_000 });
    expect(Object.keys(p.state.flags)).toEqual(expect.arrayContaining(Object.keys(flags)));
  });

  it('the half hours of the last friends go when nobody is helped any more', () => {
    const p = new Play({ now: WEDNESDAY }).outside();
    p.help('cozy');
    p.run({ type: 'outing.end' });
    const { echoes } = p.state;
    expect(echoes).toHaveLength(1);
    p.wait((MONTHS - 1) * DAY).tick();
    expect(p.state.echoes).toEqual(echoes);
    p.wait(2 * DAY).tick();
    expect(p.state.echoes).toEqual([]);
  });
});

describe('whoever stays away', () => {
  /** Without what belongs to the last walk: a phone without a network may bring the rest of it. */
  const withoutLastWalk = (s: PlayerState): Partial<PlayerState> => {
    const rests = <T extends { left?: number }>(x: T | null): T | null => (x?.left === undefined ? null : x);
    const { outing: _o, encounter: _e, walkWell: _w, updatedAt: _u, echoes: _x, ...rest } = s;
    return {
      ...rest,
      personal: s.personal.filter(isWaiting),
      boosts: s.boosts.filter(rests),
      chime: rests(s.chime),
      finder: rests(s.finder),
    };
  };
  /** Every number that tells an hour, in whatever corner of a saved game it stands: "creatures metAt". */
  const hours = (x: unknown, [first, ...more]: string[] = []): string[] => {
    if (typeof x === 'number') return x > 1e12 && x % DAY !== DAY / 2 ? [[first, more.at(-1)].join(' ').trim()] : [];
    if (typeof x !== 'object' || x === null) return [];
    return Object.entries(x).flatMap(([key, value]) => hours(value, first ? [first, ...more, key] : [key]));
  };

  /** Families that tap everywhere, for some weeks, as they are saved now and then. */
  const saves = Array.from({ length: 12 }, (_, seed) => {
    const rng = new Rng(seed * 7919 + 1);
    const p = new Play({ id: `away-${seed}`, tz: rng.pick([-480, 0, 330, 780]), guest: seed % 2 === 0 });
    if (!p.state.guest) p.run({ type: 'sys.seeds', seeds: { '2026-10-14': 5, '2026-10-15': 6, '2026-10-16': 7 } });
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    p.has('chime', 9).has('blanket', 9).has('glass', 9);
    return Array.from({ length: 500 }, (_, i) => {
      p.wait(Math.round(later(p, rng)));
      const cmd = likelyCommand(p, rng);
      if (execute(p.state, cmd, p.ctx).ok) p.run(cmd);
      return i % 40 === 39 ? [{ state: p.state, now: p.now, tz: p.tz }] : [];
    }).flat();
  }).flat();
  const after = ({ now, tz }: (typeof saves)[number], days: number) => ({ now: now + days * DAY, tz });

  it('has no hour any more after three months, except the last walk', () => {
    const before = new Set(saves.flatMap(({ state }) => hours(withoutLastWalk(state))));
    // so that this test really sees something
    expect([...before]).toEqual(
      expect.arrayContaining([
        'createdAt',
        'creatures metAt',
        'album firstAt',
        'pots plantedAt',
        'flags starter',
        'personal bornAt',
        'personal expiresAt',
        'trails expiresAt',
        'boosts until',
        'chime until',
        'finder until',
      ]),
    );
    for (const one of saves)
      expect(hours(withoutLastWalk(withoutOldTimes(one.state, after(one, MONTHS + 1))))).toEqual([]);
  });

  it('leaves no trace on the map after a day, and no numbers of a day after three months', () => {
    expect(saves.some(({ state }) => Object.keys(state.claims).length > 0)).toBe(true);
    for (const one of saves) {
      const dayLater = withoutOldTimes(one.state, after(one, 1));
      expect(dayLater.claims).toEqual({});
      expect(dayLater.day).toEqual(one.state.day);
      const { dayKey: last, pass } = one.state.day;
      const nothing = { meters: 0, activeMs: 0, purified: 0, strollPurified: 0, talks: 0, outings: 0, uses: {} };
      expect(withoutOldTimes(one.state, after(one, MONTHS + 1)).day).toEqual({ ...nothing, dayKey: last, pass });
    }
  });

  it('is only written again when there is something to forget', () => {
    for (const one of saves) {
      const clock = after(one, MONTHS + 1);
      // the database gives the keys back in another order
      const kept = JSON.parse(
        JSON.stringify(withoutOldTimes(one.state, clock), (_, x) =>
          x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).reverse()) : x,
        ),
      ) as PlayerState;
      expect(withoutOldTimes(kept, clock)).toBe(kept);
      expect(withoutOldTimes(kept, { ...clock, now: clock.now + 400 * DAY })).toBe(kept);
    }
  });

  it('finds everything again, and nothing is worth less', () => {
    for (const one of saves) {
      const clock = { ...after(one, 200), content: toy };
      const visit = (state: PlayerState): PlayerState => {
        const result = execute(state, { type: 'tick', activeMs: 0 }, clock);
        if (!result.ok) throw new Error(result.message);
        return result.state;
      };
      const [left, found] = [visit(one.state), visit(withoutOldTimes(one.state, after(one, 150)))];
      // the campfire of a walk that nobody has ended does not know the numbers of its day any more: it is generous then
      expect(found.wallet.buttons).toBeGreaterThanOrEqual(left.wallet.buttons);
      expect(found.passDays).toBeGreaterThanOrEqual(left.passDays);
      expect({ ...found, wallet: left.wallet, passDays: left.passDays }).toEqual(left);
    }
  });

  it('brings the rest of a walk months later, and everybody from it is there', () => {
    const phone = new Play({ guest: false });
    phone.run({ type: 'sys.seeds', seeds: { '2026-10-13': 1, '2026-10-14': 2, '2026-10-15': 3 } });
    phone.run({ type: 'starter.choose', speciesId: 'cozy' });
    phone.has('chime').has('fireflies', 3);
    const first = phone.state;
    phone.tape.length = 0;
    phone.outside(true).run({ type: 'item.use', item: 'chime' });
    for (let i = 0; i < 40; i++) {
      phone.walk(60);
      const [somebody] = phone.state.personal;
      if (!somebody || phone.state.light.current < 1) continue;
      phone.run({ type: 'purify.start', from: { kind: 'personal', id: somebody.id }, mode: 'steps' });
      phone.wait(5000).soothe();
    }
    phone.run({ type: 'outing.end' });
    const friends = Object.values(phone.state.creatures).map(({ uid, speciesId }) => [uid, speciesId]);
    expect(friends.length).toBeGreaterThan(8);

    const tell = (state: PlayerState, tape: Play['tape']): PlayerState =>
      tape.reduce((s, { cmd, ctx }) => {
        const result = execute(s, cmd, { ...ctx, content: toy });
        if (!result.ok) throw new Error(`${cmd.type}: ${result.message}`);
        return result.state;
      }, state);
    // wherever the network went away, and in whatever phase of a meeting that was
    for (let heard = 0; heard <= phone.tape.length; heard += 3) {
      const waiting = withoutOldTimes(tell(first, phone.tape.slice(0, heard)), after(phone, MONTHS + 9));
      const server = tell(clone(waiting), phone.tape.slice(heard));
      expect(Object.values(server.creatures).map(({ uid, speciesId }) => [uid, speciesId])).toEqual(friends);
      expect(server.wallet).toEqual(phone.state.wallet);
      expect(server.chime?.left).toBe(phone.state.chime?.left);
    }
  });

  it('is left in peace while it is still the same day somewhere', () => {
    const p = new Play({ guest: false }).outside();
    p.walk(200);
    const { state } = p;
    expect(withoutOldTimes(state, { now: p.now + 2 * HOUR, tz: p.tz })).toBe(state);
    expect(dayKey(p)).toBe(state.day.dayKey);
  });
});

describe('the name of a friend from the map', () => {
  const window = spawnWindow(WEDNESDAY);
  /** The numbers in the names of those who wait in the first cells of the map in this half hour. */
  const numbers = (seed: number, half = window, most = 60): number[] => {
    const p = new Play({ guest: false, now: half * 30 * MINUTE });
    p.run({ type: 'sys.seeds', seeds: { '2026-10-13': seed, '2026-10-14': seed, '2026-10-15': seed } });
    p.outside();
    const lived = Array.from({ length: 400 }, (_, slot) => slot).filter((x) => wildAt(toy, p.state, 0, x, half, 0));
    return lived.slice(0, most).map((slot) => {
      const from = { kind: 'wild', slot, window: half, ring: 0 } as const;
      const result = execute(p.state, { type: 'purify.start', from, mode: 'steps' }, p.ctx);
      if (!result.ok) throw new Error(result.message);
      return Number.parseInt(result.state.encounter!.id.slice(1), 36);
    });
  };

  it('is the same on the phone and on the server, and belongs to nobody else', () => {
    const phone = numbers(7);
    expect(phone).toHaveLength(60);
    expect(numbers(7)).toEqual(phone);
    const all = [...phone, ...numbers(7, window + 1), ...numbers(8)];
    expect(new Set(all).size).toBe(all.length);
    for (const n of all) {
      expect(n).toBeGreaterThanOrEqual(1e15);
      // with a letter in front: anything longer would not be known again when it comes back from its trail
      expect(n.toString(36)).toHaveLength(10);
    }
  });

  it('does not tell in which half hour or in which cell of the map that was', () => {
    // neighbours are no neighbours: the number goes up as often as down
    const cells = numbers(7);
    const up = cells.filter((n, i) => n > cells[i - 1]!).length;
    expect(Math.abs(up - 30)).toBeLessThan(12);
    // and the same place at the same hour has any number at all, depending on the seed of the day
    const days = Array.from({ length: 200 }, (_, seed) => (numbers(seed, window, 1)[0]! - 1e15) / 2 ** 51);
    for (const share of [0.25, 0.5, 0.75])
      expect(Math.abs(days.filter((x) => x < share).length / 200 - share), `${share}`).toBeLessThan(0.12);
  });
});
