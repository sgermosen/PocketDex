import { describe, expect, it } from 'vitest';
import type { EventDef, GameContent, Ring, SpawnView } from '../src/index.ts';
import {
  BALANCE,
  carnivalHour,
  chancesNow,
  echoIn,
  forecast,
  HOUR,
  isPicked,
  legendOf,
  Rng,
  regionStars,
  rideGuests,
  rollCreature,
  spawnWindow,
  wellAt,
  wildAt,
  windowStart,
} from '../src/index.ts';
import { Play, WEDNESDAY } from './support/play.ts';
import { toy, toyRaw, toyWith } from './support/toy-content.ts';

const RINGS: Ring[] = [0, 1, 2];
const noon = { now: WEDNESDAY, tz: 0 };
const view = (change: Partial<SpawnView> = {}): SpawnView => ({
  ...new Play().state,
  seeds: { '2026-10-14': 7 },
  flavour: 5,
  ...change,
});
const cleared = { meadow: { unlocked: true, stage: 4, stages: {}, cleared: true, introSeen: true } };
const shareOf = (c: GameContent, v: SpawnView, ring: Ring, id: string, clock = noon): number =>
  chancesNow(c, v, clock, ring).find((r) => r.species.id === id)?.share ?? 0;

describe('who can turn up', () => {
  it('the shares add up to one, in every ring, with and without a festival', () => {
    for (const clock of [noon, { now: Date.parse('2026-12-24T10:00:00Z'), tz: 0 }]) {
      for (const ring of RINGS) {
        const sum = chancesNow(toy, view(), clock, ring).reduce((n, r) => n + r.share, 0);
        expect(sum).toBeCloseTo(1, 10);
      }
    }
  });

  it('rarer friends live farther out', () => {
    const rare = RINGS.map((ring) =>
      chancesNow(toy, view(), noon, ring)
        .filter((r) => ['rare', 'epic'].includes(r.species.rarity))
        .reduce((n, r) => n + r.share, 0),
    );
    expect(rare[0]!).toBeLessThan(rare[1]!);
    expect(rare[1]!).toBeLessThan(rare[2]!);
  });

  it('no guardian, no legend before the globe is free, and a legend at the edge afterwards', () => {
    for (const ring of RINGS) {
      const ids = chancesNow(toy, view(), noon, ring).map((r) => r.species.id);
      expect(ids).not.toContain('meadow-guardian');
      expect(ids).not.toContain('meadow-legend');
    }
    const free = view({ realms: cleared });
    expect(legendOf(toy, 'meadow')!.id).toBe('meadow-legend');
    expect(RINGS.map((ring) => shareOf(toy, free, ring, 'meadow-legend') > 0)).toEqual([false, true, true]);
    expect(shareOf(toy, free, 2, 'meadow-legend')).toBeLessThan(0.02);
  });

  it('home time, neighbourhood and house rules change the odds, never the possibility', () => {
    const night = { now: Date.parse('2026-10-14T22:00:00Z'), tz: 0 };
    expect(shareOf(toy, view(), 0, 'dream', night)).toBeGreaterThan(shareOf(toy, view(), 0, 'dream') * 3);
    const stars = regionStars(toy, 'meadow', 5);
    expect(stars).toHaveLength(BALANCE.spawn.regionStars);
    const other = Array.from({ length: 64 }, (_, i) => i).find(
      (f) => !regionStars(toy, 'meadow', f).includes(stars[0]!),
    )!;
    expect(shareOf(toy, view(), 0, stars[0]!)).toBeGreaterThan(
      shareOf(toy, view({ flavour: other }), 0, stars[0]!) * 2,
    );

    const harbor = view({ realm: 'harbor' });
    const high = { now: Math.floor(WEDNESDAY / (2 * HOUR)) * 2 * HOUR, tz: 0 };
    const low = { now: high.now + HOUR, tz: 0 };
    expect(shareOf(toy, harbor, 0, 'harbor-tune', low)).toBeGreaterThan(shareOf(toy, harbor, 0, 'harbor-tune', high));
    expect(shareOf(toy, harbor, 0, 'harbor-tune', high)).toBeGreaterThan(0);
  });

  it('the forecast is the truth', () => {
    const v = view();
    const rng = new Rng(3);
    const seen = new Map<string, number>();
    for (let i = 0; i < 20_000; i++) {
      const { speciesId } = rollCreature(toy, v, noon, 1, rng)!;
      seen.set(speciesId, (seen.get(speciesId) ?? 0) + 1);
    }
    for (const row of forecast(toy, v, noon, 1))
      expect((seen.get(row.species.id) ?? 0) / 20_000).toBeCloseTo(row.share, 1.7);
  });

  it('festival guests come as often as promised, their legend never by chance', () => {
    const clock = { now: Date.parse('2026-12-24T10:00:00Z'), tz: 0 };
    expect(shareOf(toy, view(), 0, 'snowflake', clock)).toBeCloseTo(0.3);
    expect(shareOf(toy, view({ realms: cleared }), 2, 'winter-legend', clock)).toBe(0);
  });

  it('about one in sixty sparkles, whoever plays and however long they have waited', () => {
    const rng = new Rng(11);
    let sparkling = 0;
    for (let i = 0; i < 30_000; i++) if (rollCreature(toy, view(), noon, 0, rng)!.prismatic) sparkling++;
    expect(sparkling / 30_000).toBeGreaterThan(1 / 72);
    expect(sparkling / 30_000).toBeLessThan(1 / 50);
  });

  it('an empty neighbourhood stays quiet instead of breaking', () => {
    const nobody = toyWith({ disabledSpecies: toyRaw.species.map((s) => s.id) });
    expect(rollCreature(nobody, view(), noon, 0, new Rng(1))).toBeNull();
    expect(chancesNow(nobody, view(), noon, 0)).toEqual([]);
    const p = new Play({ content: nobody, now: '2026-12-24T10:00:00Z' });
    p.outside();
    p.walk(1000);
    expect(p.state.personal).toEqual([]);
  });

  it('a creature that was switched off does not come, not even with a chime', () => {
    const without = toyWith({ disabledSpecies: ['cozy'] });
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++)
      expect(rollCreature(without, view(), noon, 0, rng, 'cozy')!.speciesId).not.toBe('cozy');
  });
});

describe('a cell of the map', () => {
  const window = spawnWindow(WEDNESDAY);

  it('holds the same friend for the whole family, and changes every half hour', () => {
    const all = (seed: number, w = window) =>
      Array.from({ length: 200 }, (_, slot) => wildAt(toy, view({ seeds: { '2026-10-14': seed } }), 0, slot, w, 0));
    expect(all(7)).toEqual(all(7));
    expect(all(8)).not.toEqual(all(7));
    expect(all(7, window + 1)).not.toEqual(all(7));
    const active = all(7).filter(Boolean).length / 200;
    expect(active).toBeGreaterThan(BALANCE.spawn.activeShare - 0.12);
    expect(active).toBeLessThan(BALANCE.spawn.activeShare + 0.12);
  });

  it('is empty without a seed, or when the number makes no sense', () => {
    expect(wildAt(toy, view({ seeds: {} }), 0, 1, window, 0)).toBeNull();
    for (const slot of [-1, 1.5, Number.NaN, 1e9]) expect(wildAt(toy, view(), 0, slot, window, 0)).toBeNull();
    expect(wildAt(toy, view(), 0, 1, Number.NaN, 0)).toBeNull();
  });

  it('uses the seed of the day in which its half hour began', () => {
    const midnight = spawnWindow(Date.parse('2026-10-15T00:00:00Z'));
    const v = view({ seeds: { '2026-10-14': 1, '2026-10-15': 2 } });
    const only15 = view({ seeds: { '2026-10-15': 2 } });
    const slots = Array.from({ length: 60 }, (_, i) => i);
    expect(slots.map((s) => wildAt(toy, v, 0, s, midnight, 0))).toEqual(
      slots.map((s) => wildAt(toy, only15, 0, s, midnight, 0)),
    );
    expect(slots.every((s) => wildAt(toy, only15, 0, s, midnight - 1, 0) === null)).toBe(true);
  });

  describe('that a phone without a network draws from an older list', () => {
    const slots = Array.from({ length: 1_500 }, (_, i) => i);
    const people = (c: GameContent) => slots.map((slot) => wildAt(c, view(), 0, slot, window, 0));
    const today = { start: '10-01', end: '10-31' };
    const guest: EventDef = { ...toyRaw.events[1]!, id: 'surprise', window: today, quests: [] };
    const { species } = toyRaw;
    const newcomer = { ...species.find((s) => s.id === 'pond')!, id: 'newcomer', line: 'newcomer' };
    const stars = regionStars(toy, 'meadow', 5);
    const one = species.find((s) => s.realm === 'meadow' && s.rarity === 'common' && !stars.includes(s.id))!.id;

    it.each<[string, string, GameContent]>([
      ['whoever rests', one, toyWith({ disabledSpecies: [one] })],
      ['somebody new', 'newcomer', toyWith({}, { species: [newcomer, ...species] })],
      [
        'somebody who is rarer now',
        one,
        toyWith({}, { species: species.map((s) => (s.id === one ? { ...s, rarity: 'uncommon' } : s)) }),
      ],
      ['a festival that the console has added', 'tadpole', toyWith({ events: [guest] })],
    ])('changes only the places of %s', (_, who, changed) => {
      expect(regionStars(changed, 'meadow', 5)).toEqual(stars);
      const [before, after] = [people(toy), people(changed)];
      const others = slots.filter((i) => before[i]?.speciesId !== who && after[i]?.speciesId !== who);
      expect(others.map((i) => after[i])).toEqual(others.map((i) => before[i]));
      expect(others.length).toBeLessThan(slots.length);
    });

    it('keeps the stars of the neighbourhood and the guests of the ride as well', () => {
      const p = new Play();
      p.tick();
      const guests = rideGuests(toy, p.state, p, 2);
      for (const id of species.filter((s) => s.stage === 1).map((s) => s.id)) {
        const without = toyWith({ disabledSpecies: [id] });
        const missing = (old: string[], now: string[]) => old.filter((x) => x !== id && !now.includes(x));
        expect(missing(stars, regionStars(without, 'meadow', 5))).toEqual([]);
        // the odds of the others grow when somebody of their rarity rests, so one of them can overtake another one
        expect(missing(guests, rideGuests(without, p.state, p, 2)).length).toBeLessThanOrEqual(1);
      }
    });
  });

  it('has a well or not, for ever', () => {
    const share = Array.from({ length: 4000 }, (_, i) => i).filter(wellAt).length / 4000;
    expect(share).toBeCloseTo(BALANCE.well.activeShare, 1);
  });
});

describe('the echo globe', () => {
  const echo = toyWith({}, { realms: toyRaw.realms.map((r) => ({ ...r, rule: 'echo' as const })) });

  it('repeats the last element from the next half hour on, and nobody changes under the finger', () => {
    const p = new Play({ content: echo }).outside();
    const window = spawnWindow(p.now);
    const people = (w: number) =>
      Array.from({ length: 150 }, (_, slot) => wildAt(echo, p.state, 0, slot, w, 0)?.speciesId);
    const before = people(window);
    p.help('zap');
    expect(echoIn(p.state, window)).toBeUndefined();
    expect(people(window)).toEqual(before);
    expect(echoIn(p.state, window + 1)).toBe('zap');
    p.now = windowStart(window + 1) + 1000;
    p.run({ type: 'outing.end' });
    p.outside();
    const next = people(window + 1);
    p.help('frost');
    expect(people(window + 1)).toEqual(next);
    expect(shareOf(echo, p.state, 0, 'zap', { now: p.now, tz: 0 })).toBeGreaterThan(
      shareOf(echo, { ...p.state, echoes: [] }, 0, 'zap', { now: p.now, tz: 0 }) * 1.5,
    );
    // whoever stood on the screen when the half hour ended is still the same one
    expect(people(window)).toEqual(before);
  });
});

describe('the carnival', () => {
  it('has its lucky hour in daylight', () => {
    for (let i = 1; i <= 28; i++) {
      const hour = carnivalHour(`2026-02-${String(i).padStart(2, '0')}`);
      expect(hour).toBeGreaterThanOrEqual(10);
      expect(hour).toBeLessThan(19);
    }
  });
});

describe('Cloud Ride guests', () => {
  it('are called by their name after the family has picked them, on this day', () => {
    const p = new Play().has('ride').outside();
    const [one, other] = rideGuests(toy, p.state, p, 2);
    const picked = () => [one, other].map((id) => isPicked(p.state, id!));
    expect(picked()).toEqual([false, false]);
    p.run({ type: 'item.use', item: 'ride', guest: other! });
    expect(picked()).toEqual([false, true]);
    p.toNextDay().tick();
    expect(picked()).toEqual([false, false]);
  });

  it('are never the same one twice, also when a festival invites somebody from this globe', () => {
    const window = { start: '10-01', end: '10-31' };
    const party: EventDef = {
      ...toyRaw.events[1]!,
      id: 'party',
      window,
      species: ['kite'],
      spawnShare: 0.9,
      quests: [],
    };
    const p = new Play({ content: toyWith({ events: [party] }) });
    for (let i = 0; i < 14; i++) {
      p.toNextDay().tick();
      const guests = rideGuests(p.content, p.state, p, 2);
      expect(new Set(guests).size).toBe(BALANCE.limits.rideGuests);
    }
  });

  it('are three, known before, the same all day, never a legend', () => {
    const p = new Play();
    p.tick();
    const guests = rideGuests(toy, p.state, p, 2);
    expect(guests).toHaveLength(BALANCE.limits.rideGuests);
    expect(new Set(guests).size).toBe(guests.length);
    p.wait(8 * HOUR);
    expect(rideGuests(toy, p.state, p, 2)).toEqual(guests);
    const free = new Play();
    free.set((s) => void (s.realms = { ...s.realms, ...cleared }));
    for (let i = 0; i < 60; i++) {
      free.toNextDay().tick();
      for (const id of rideGuests(toy, free.state, free, 2)) {
        expect(toy.speciesById.get(id)).toMatchObject({ stage: 1 });
        expect(toy.speciesById.get(id)!.rarity).not.toBe('legendary');
      }
    }
  });
});
