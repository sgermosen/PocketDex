import type { AtlasPack, LatLng, QuietCircle, Vec2 } from '@game/core';
import { distance, project, unproject } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { GlobeMap, PlacedGlobe } from '../src/index.ts';
import { buildGlobeMap, emptyGlobeMap, isDry, packsFor, personalPlace, quietSpot, walkable } from '../src/index.ts';
import { groundOf } from '../src/map/ground.ts';
import { patient } from './clock.ts';
import { center, map as town } from './home.ts';
import { makeTown, packsOf } from './town.ts';

patient();

const GLOBE: PlacedGlobe = town.globe;
const shapes = makeTown(800);
const PACKS = packsOf(shapes, center, 800);

/** The corner where four squares meet. */
const CORNER: LatLng = {
  lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * 1544) / 4096))) * 180) / Math.PI,
  lng: (2005 / 4096) * 360 - 180,
};
const AT_CORNER: PlacedGlobe = { ...GLOBE, center: CORNER };
const FOUR = packsOf(shapes, CORNER, 800);

/** The circle in the metres of a square, as the server and the phone write it down. */
const inside = (pack: AtlasPack, middle: LatLng, pos: Vec2, r: number): QuietCircle => {
  const { x, y } = project(pack.origin, unproject(middle, pos));
  return { x: Math.round(x), y: Math.round(y), r };
};
const withCircle = (packs: AtlasPack[], middle: LatLng, pos: Vec2, r: number, into = packs): AtlasPack[] =>
  packs.map((pack) => (into.includes(pack) ? { ...pack, quiet: [inside(pack, middle, pos, r)] } : pack));
const waitingIn = (map: GlobeMap, pos: Vec2, r: number) => map.places.filter((p) => distance(p.pos, pos) < r);

describe('a place that is not safe', () => {
  const nest = town.places.find((p) => p.well && Math.hypot(p.pos.x, p.pos.y) < 500)!;
  const RADIUS = 60;
  const quiet = buildGlobeMap(GLOBE, withCircle(PACKS, center, nest.pos, RADIUS));

  it('changes nothing for a map without one', () => {
    expect(town.quiet).toEqual([]);
    expect(buildGlobeMap(GLOBE, PACKS)).toEqual(town);
    expect(
      buildGlobeMap(
        GLOBE,
        PACKS.map((pack) => ({ ...pack, quiet: [] })),
      ),
    ).toEqual(town);
  });

  it('is left by everybody. Whoever still finds room in the same square moves there', () => {
    // a metre and a half: every pack is rounded to whole metres
    expect(waitingIn(town, nest.pos, RADIUS).length).toBeGreaterThan(0);
    expect(waitingIn(quiet, nest.pos, RADIUS - 1.5)).toEqual([]);
    const before = new Map(town.places.map((p) => [p.slot, p.pos]));
    const after = new Map(quiet.places.map((p) => [p.slot, p.pos]));
    // no number is new, so nothing that the server knows about this globe has changed its meaning
    expect([...after.keys()].filter((slot) => !before.has(slot))).toEqual([]);
    const moved = quiet.places.filter((p) => distance(p.pos, before.get(p.slot)!) > 0);
    expect(moved.length).toBeGreaterThan(0);
    for (const { pos } of moved) expect(distance(pos, nest.pos)).toBeLessThan(RADIUS + 140);
    for (const { slot, pos } of town.places)
      if (distance(pos, nest.pos) > RADIUS + 140) expect(after.get(slot)).toEqual(pos);
  });

  it('has no well any more', () => {
    expect(quiet.places.some((p) => p.well && distance(p.pos, nest.pos) < RADIUS - 1.5)).toBe(false);
    expect(quiet.places.find((p) => p.slot === nest.slot)?.pos).not.toEqual(nest.pos);
  });

  it('keeps visitors out as well, also when somebody stands in the middle of it', () => {
    for (let seed = 0; seed < 200; seed++) {
      const from = { x: nest.pos.x + (seed % 7) * 9 - 27, y: nest.pos.y + (seed % 5) * 11 - 22 };
      const visitor = personalPlace(quiet, from, seed);
      expect(distance(visitor, nest.pos), `seed ${seed}`).toBeGreaterThan(RADIUS - 1.5);
    }
  });

  it('is not in between when somebody comes to meet a child beside it, as at the edge of a cliff', () => {
    // a row of circles from the west to the east, and a park on both sides of it
    const line = Array.from({ length: 101 }, (_, i): QuietCircle => ({ x: 1500 + i * 10, y: 2000, r: 14 }));
    const pack: AtlasPack = {
      ...PACKS[0]!,
      roads: [{ c: 'path', p: [1500, 1900, 2500, 1900] }],
      parks: [[1500, 1800, 2500, 1800, 2500, 2200, 1500, 2200]],
      water: [],
      buildings: [],
      spots: [],
      quiet: line,
    };
    const middle = unproject(pack.origin, { x: 2000, y: 2000 });
    const map = buildGlobeMap({ ...GLOBE, center: middle, radiusM: 300 }, [pack]);
    for (const y of [-20, -12, -4, 4, 12, 20])
      for (let seed = 0; seed < 100; seed++) {
        const visitor = personalPlace(map, { x: 0, y }, seed);
        expect(Math.sign(visitor.y), `${y} m from the edge, seed ${seed}`).toBe(Math.sign(y));
        expect(Math.abs(visitor.y)).toBeGreaterThan(9);
      }
  });

  it('is no place for the gate or the lantern, but everybody may walk through', () => {
    expect(isDry(town, nest.pos)).toBe(true);
    expect(isDry(quiet, nest.pos)).toBe(false);
    expect(walkable(quiet, nest.pos)).toBe(true);
    expect(quiet.roads).toEqual(town.roads);
  });

  it('ignores what is no circle', () => {
    const broken = [
      { x: 1, y: Number.NaN, r: 9 },
      { x: 1, y: 1 },
    ] as QuietCircle[];
    expect(
      buildGlobeMap(
        GLOBE,
        PACKS.map((pack) => ({ ...pack, quiet: broken })),
      ),
    ).toEqual(town);
  });

  it('may be so large that hardly anybody is left. Then there is a meadow, and nobody walks along real streets', () => {
    const none = buildGlobeMap(GLOBE, withCircle(PACKS, center, { x: 0, y: 0 }, 900));
    expect(none).toEqual(emptyGlobeMap(GLOBE));
    expect(none.attribution).toBe('');
  });
});

describe('a circle at the seam of the squares', () => {
  const plain = buildGlobeMap(AT_CORNER, FOUR);
  const RADIUS = 90;

  it('counts once when all four squares bring it, and on both sides when only one does', () => {
    expect(FOUR).toHaveLength(4);
    expect(waitingIn(plain, { x: 0, y: 0 }, RADIUS).length).toBeGreaterThan(1);
    const all = buildGlobeMap(AT_CORNER, withCircle(FOUR, CORNER, { x: 0, y: 0 }, RADIUS));
    expect(all.quiet).toHaveLength(1);
    expect(waitingIn(all, { x: 0, y: 0 }, RADIUS - 1.5)).toEqual([]);
    const one = buildGlobeMap(AT_CORNER, withCircle(FOUR, CORNER, { x: 0, y: 0 }, RADIUS, [FOUR[2]!]));
    expect(waitingIn(one, { x: 0, y: 0 }, RADIUS - 1.5)).toEqual([]);
  });

  it('is there although its middle lies in a square that this globe does not need', () => {
    const far = { x: 820, y: 0 };
    const map = buildGlobeMap(AT_CORNER, withCircle(FOUR, CORNER, far, 100));
    expect(waitingIn(plain, far, 100).length).toBeGreaterThan(0);
    expect(waitingIn(map, far, 98)).toEqual([]);
  });
});

describe('"not here" on the own phone', () => {
  const pos = { x: 212, y: -340 };

  it('is a circle in the metres of the one square where it lies', () => {
    const spot = quietSpot(GLOBE, pos, 40);
    expect(packsFor(GLOBE)).toContain(spot.id);
    expect(spot).toMatchObject({ r: 40 });
    const pack = PACKS.find(({ id }) => id === spot.id)!;
    expect(spot).toEqual({ id: pack.id, ...inside(pack, center, pos, 40) });
  });

  it('stays where it is when the globe is moved', () => {
    const { id, ...circle } = quietSpot(AT_CORNER, pos, 40);
    const moved: PlacedGlobe = { ...AT_CORNER, center: unproject(CORNER, { x: 300, y: 200 }) };
    const drawn = (globe: PlacedGlobe): Vec2 =>
      buildGlobeMap(
        globe,
        FOUR.map((pack) => (pack.id === id ? { ...pack, quiet: [circle] } : pack)),
      ).quiet[0]!;
    expect(distance(drawn(AT_CORNER), pos)).toBeLessThan(1);
    expect(distance(drawn(moved), { x: pos.x - 300, y: pos.y - 200 })).toBeLessThan(1);
  });

  it('sends away whoever was touched', () => {
    const { pos: friend } = town.places.find((p) => Math.hypot(p.pos.x, p.pos.y) < 400)!;
    const { id, ...circle } = quietSpot(GLOBE, friend, 40);
    const map = buildGlobeMap(
      GLOBE,
      PACKS.map((pack) => (pack.id === id ? { ...pack, quiet: [circle] } : pack)),
    );
    expect(groundOf(map).standable(friend.x, friend.y)).toBe(false);
    expect(waitingIn(map, friend, 38)).toEqual([]);
  });
});
