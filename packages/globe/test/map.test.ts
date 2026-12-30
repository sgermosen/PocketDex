import type { AtlasPack, LatLng, Vec2 } from '@game/core';
import { BALANCE, distance, project, unproject, wellAt } from '@game/core';
import { describe, expect, it, vi } from 'vitest';
import { lengthOf } from '../src/geometry/lines.ts';
import { isSimple, signedArea } from '../src/geometry/rings.ts';
import type { GlobeMap, PlacedGlobe } from '../src/index.ts';
import { buildGlobeMap, emptyGlobeMap, placesNear, walkable } from '../src/index.ts';
import { Areas, groundOf, WATER_CLEAR_M } from '../src/map/ground.ts';
import { cellGrid } from '../src/slots.ts';
import { patient, timed } from './clock.ts';
import type { Town } from './town.ts';
import { makeTown, packsOf } from './town.ts';

patient();

const SALT = 'AAECAwQFBgcICQoLDA0ODw';
const MADRID: LatLng = { lat: 40.4168, lng: -3.7038 };
const globeAt = (center: LatLng, radiusM = 800): PlacedGlobe => ({ center, radiusM, salt: SALT });

/** The corner where four tiles meet. */
const cornerOf = (x: number, y: number): LatLng => ({
  lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 4096))) * 180) / Math.PI,
  lng: (x / 4096) * 360 - 180,
});
const area = (rings: number[][]): number => rings.reduce((sum, r) => sum + signedArea(r), 0);
const roadLength = (map: GlobeMap): number => map.roads.reduce((sum, r) => sum + lengthOf(r.p), 0);
/** Distance of the farthest corner. Not a number when any coordinate is broken. */
const reach = (map: GlobeMap): number => {
  let far = 0;
  for (const p of [...map.roads.map((r) => r.p), ...map.parks, ...map.water, ...map.buildings.map((b) => b.p)])
    for (let i = 0; i < p.length; i += 2) far = Math.max(far, Math.hypot(p[i]!, p[i + 1]!));
  return far;
};

/** Metres to the closest shore, also from the middle of the water. */
const toShore = (map: GlobeMap, { x, y }: Vec2): number => {
  const { water } = groundOf(map);
  return water.inside(x, y) ? 0 : water.borderDistance(x, y, 40);
};

const town = makeTown(800);
const madrid = buildGlobeMap(globeAt(MADRID), packsOf(town, MADRID, 800));

describe('the map of a globe', () => {
  it('is cut to the disc and has only clean outlines', () => {
    expect(reach(madrid)).toBeLessThanOrEqual(800.01);
    for (const r of [...madrid.parks, ...madrid.water, ...madrid.buildings.map((b) => b.p)])
      expect(isSimple(r)).toBe(true);
    expect(madrid.buildings.every((b) => signedArea(b.p) > 0)).toBe(true);
    expect(madrid.attribution).toBe('© OpenStreetMap contributors');
    expect(JSON.parse(JSON.stringify(madrid))).toEqual(madrid);
  });

  it('has a place about every 70 m where people may stand', () => {
    expect(madrid.places.length).toBeGreaterThan(300);
    const ground = groundOf(madrid);
    const slots = new Set<number>();
    for (const { slot, pos } of madrid.places) {
      slots.add(slot);
      expect(slot).toBeGreaterThanOrEqual(0);
      expect(slot).toBeLessThan(4096);
      expect(walkable(madrid, pos)).toBe(true);
      expect(ground.onRoad(pos.x, pos.y, 0.5)).toBe(false);
      expect(ground.water.inside(pos.x, pos.y)).toBe(false);
      expect(ground.inHouse(pos.x, pos.y, 0.5)).toBe(false);
      expect(ground.nearestRoad(pos.x, pos.y, 8, (c) => c === 'major')).toBeNull();
    }
    expect(slots.size).toBe(madrid.places.length);
    const closest = madrid.places.map((p) => distance(p.pos, placesNear(madrid, p.pos, 300)[1]!.pos));
    expect(Math.min(...closest)).toBeGreaterThanOrEqual(12);
    expect(closest.reduce((a, b) => a + b, 0) / closest.length).toBeGreaterThan(35);
  });

  it('marks the ring of every place as the rules see it', () => {
    for (const { pos, ring } of madrid.places) {
      const share = Math.hypot(pos.x, pos.y) / 800;
      expect(ring).toBe(share < BALANCE.reach.ringEdges[0] ? 0 : share < BALANCE.reach.ringEdges[1] ? 1 : 2);
    }
  });

  it('puts wells only where the server expects them, on public spots if possible, and not close together', () => {
    const wells = madrid.places.filter((p) => p.well);
    expect(wells.length).toBeGreaterThan(18);
    for (const w of wells) expect(wellAt(w.slot)).toBe(true);
    for (const a of wells)
      for (const b of wells) if (a !== b) expect(distance(a.pos, b.pos)).toBeGreaterThanOrEqual(130);
    const publicShare = (list: typeof wells): number => list.filter((p) => p.spot).length / list.length;
    expect(publicShare(wells)).toBeGreaterThan(3 * publicShare(madrid.places));
  });

  it('is the same on every phone of the family, whatever the order of the packs', () => {
    const corner = cornerOf(2005, 1544);
    const packs = packsOf(town, corner, 800);
    expect(packs).toHaveLength(4);
    const a = buildGlobeMap(globeAt(corner), packs);
    const b = buildGlobeMap(globeAt(corner), [...packs].reverse());
    expect(b).toEqual(a);
  });

  it('is the same in an engine whose sine has another last digit', () => {
    const packs = packsOf(town, MADRID, 800);
    const meadow = emptyGlobeMap(globeAt(MADRID));
    const inexact = ['sin', 'cos', 'tan', 'atan', 'atan2', 'sinh', 'exp', 'log', 'pow', 'hypot'] as const;
    const spies = inexact.map((name) => {
      const real = Math[name] as (...v: number[]) => number;
      return vi.spyOn(Math, name).mockImplementation((...v: number[]) => real(...v) * (1 + 4 * Number.EPSILON));
    });
    try {
      expect(Math.sin(1)).not.toBe(0.8414709848078965);
      expect(buildGlobeMap(globeAt(MADRID), packs)).toEqual(madrid);
      expect(emptyGlobeMap(globeAt(MADRID))).toEqual(meadow);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it('gives other slot numbers, but the same places, to a family with another salt', () => {
    const other = buildGlobeMap({ ...globeAt(MADRID), salt: 'DwECAwQFBgcICQoLDA0ODw' }, packsOf(town, MADRID, 800));
    expect(other.roads).toEqual(madrid.roads);
    const mine = new Set(madrid.places.map((p) => p.slot));
    const shared = other.places.filter((p) => mine.has(p.slot)).length;
    // two random selections share about n * n / 4096 numbers
    const chance = (mine.size * other.places.length) / 4096;
    expect(Math.abs(shared - chance)).toBeLessThan(4 * Math.sqrt(chance));
  });

  it('finds the places around a point, closest first', () => {
    const pos = { x: 100, y: -50 };
    const near = placesNear(madrid, pos, 190);
    expect(near).toHaveLength(madrid.places.filter((p) => distance(p.pos, pos) <= 190).length);
    near.forEach((p, i) => {
      if (i) expect(distance(p.pos, pos)).toBeGreaterThanOrEqual(distance(near[i - 1]!.pos, pos));
    });
  });
});

describe('seams between region packs', () => {
  const corner = cornerOf(2005, 1544);
  const split = buildGlobeMap(globeAt(corner), packsOf(town, corner, 800));
  const whole = buildGlobeMap(globeAt(corner), packsOf(town, corner, 800, { whole: true }));

  it('nothing is missing and nothing is there twice', () => {
    // what the town really contains inside the disc: count with one single pack
    const single = buildGlobeMap(globeAt(MADRID), packsOf(town, MADRID, 800));
    for (const map of [split, whole]) {
      expect(Math.abs(roadLength(map) / roadLength(single) - 1)).toBeLessThan(0.004);
      expect(Math.abs(area(map.parks) / area(single.parks) - 1)).toBeLessThan(0.01);
      expect(Math.abs(area(map.water) / area(single.water) - 1)).toBeLessThan(0.01);
      expect(Math.abs(map.buildings.length - single.buildings.length)).toBeLessThanOrEqual(3);
      expect(Math.abs(map.places.length - single.places.length)).toBeLessThan(12);
      expect(map.parks.length).toBe(single.parks.length);
      expect(map.water.length).toBe(single.water.length);
    }
  });

  it('roads go through: no loose ends on the seam', () => {
    const ends = split.roads.flatMap(
      ({ p }) =>
        [
          [p[0]!, p[1]!],
          [p[p.length - 2]!, p[p.length - 1]!],
        ] as Array<[number, number]>,
    );
    const loose = ends.filter(([x, y]) => (Math.abs(x) < 2 || Math.abs(y) < 2) && Math.hypot(x, y) < 780);
    // an end may lie there by chance if the town itself has one (a crossing on the seam); it then touches another road
    for (const [x, y] of loose) {
      const others = split.roads.filter(({ p }) => {
        for (let i = 2; i < p.length; i += 2) {
          const [ax, ay, bx, by] = [p[i - 2]!, p[i - 1]!, p[i]!, p[i + 1]!];
          const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
          const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2));
          if (Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) < 2) return true;
        }
        return false;
      });
      expect(others.length).toBeGreaterThan(1);
    }
  });
});

describe('special places on Earth', () => {
  const check = (center: LatLng, radiusM: number): GlobeMap => {
    const map = buildGlobeMap(globeAt(center, radiusM), packsOf(town, center, radiusM));
    // the town is 40 m wide everywhere on Earth: no stretching, no gap
    expect(Math.abs(roadLength(map) / roadLength(madrid) - 1)).toBeLessThan(0.006);
    expect(Math.abs(map.buildings.length - madrid.buildings.length)).toBeLessThanOrEqual(6);
    expect(Math.abs(area(map.parks) / area(madrid.parks) - 1)).toBeLessThan(0.015);
    expect(map.places.length).toBeGreaterThan(300);
    return map;
  };

  it('works on the date line', () => {
    for (const lng of [180, -180, 179.9999, -179.9995]) check({ lat: -17.2, lng }, 800);
  });

  it('works at 65 degrees north, where a degree of longitude is short', () => {
    const oulu = { lat: 65.0121, lng: 25.4651 };
    const map = check(oulu, 800);
    // a place 500 m east on Earth is 500 m east on the map
    const pos = project(map.globe.center, unproject(oulu, { x: 500, y: 0 }));
    expect(pos.x).toBeCloseTo(500, 1);
  });
});

describe('an island in a lake', () => {
  it('is dry: people walk and find places there, but not in the water around it', () => {
    const shore = [-300, -200, 300, -200, 300, 200, -300, 200, -300, -200];
    const island = [-120, -90, -120, 90, 120, 90, 120, -90, -120, -90];
    const roads = [
      { c: 'street' as const, p: [-600, 260, 600, 260] },
      { c: 'path' as const, p: [0, 260, 0, -60, 80, -60] },
    ];
    const lake = { roads, water: [[...shore, ...island]], parks: [], buildings: [], spots: [] };
    const map = buildGlobeMap(globeAt(MADRID), packsOf(lake, MADRID, 800));
    expect(map.water.map((r) => Math.sign(signedArea(r))).sort()).toEqual([-1, 1]);
    expect(area(map.water) / (600 * 400 - 240 * 180)).toBeCloseTo(1, 1);
    const ground = groundOf(map);
    const onIsland = map.places.filter((p) => Math.abs(p.pos.x) < 118 && Math.abs(p.pos.y) < 88);
    expect(onIsland.length).toBeGreaterThan(2);
    expect(walkable(map, { x: 5, y: -30 })).toBe(true);
    for (const pos of [
      { x: -200, y: 0 },
      { x: 200, y: 0 },
      { x: 60, y: -150 },
    ]) {
      expect(walkable(map, pos)).toBe(false);
      expect(ground.water.inside(pos.x, pos.y)).toBe(true);
    }
    // the path to the island is a bridge
    expect(walkable(map, { x: 0, y: 150 })).toBe(true);
    for (const p of map.places) expect(ground.water.inside(p.pos.x, p.pos.y)).toBe(false);
  });
});

describe('water', () => {
  const nothing: Town = { roads: [], water: [], parks: [], buildings: [], spots: [] };
  const box = (x0: number, y0: number, x1: number, y1: number): number[] => [x0, y0, x1, y0, x1, y1, x0, y1];
  const every = (from: number, to: number, step: number): number[] =>
    Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  const mapOf = (what: Partial<Town>, center = MADRID, radiusM = 400): GlobeMap =>
    buildGlobeMap(globeAt(center, radiusM), packsOf({ ...nothing, ...what }, center, radiusM));

  /** Streets every hundred metres, with rows of houses right at the pavement and narrow gaps between them. */
  const quays = [-14, 14];
  const rows = [...every(-514, -114, 100), ...quays, ...every(114, 514, 100)];
  const oldTown: Partial<Town> = {
    roads: [
      ...rows.map((y) => ({ c: 'street' as const, p: [-500, y, 500, y] })),
      ...every(-450, 450, 100).map((x) => ({ c: 'street' as const, p: [x, -500, x, 500] })),
    ],
    buildings: rows.flatMap((y) =>
      every(-436, 414, 17).map((x) => ({
        h: 9,
        p: y < 0 ? box(x, y - 18, x + 13, y - 6) : box(x, y + 6, x + 13, y + 18),
      })),
    ),
  };
  const canal = [box(-600, -5, 600, 5)];

  it('has nobody closer than five metres to it, and the town is as full as before', () => {
    expect(WATER_CLEAR_M).toBe(5);
    expect(madrid.places.length).toBeGreaterThan(300);
    const closest = madrid.places.map(({ pos }) => toShore(madrid, pos));
    expect(Math.min(...closest)).toBeGreaterThanOrEqual(5);
    // the river does lead through the town: some wait where it can be seen
    expect(closest.filter((d) => d < 25).length).toBeGreaterThan(5);
  });

  it('lets a town with a canal keep its creatures', () => {
    const dry = mapOf(oldTown);
    const wet = mapOf({ ...oldTown, water: canal });
    const beside = (map: GlobeMap) => map.places.filter(({ pos }) => Math.abs(pos.y) < 40);
    expect(dry.water).toHaveLength(0);
    expect(area(wet.water)).toBeGreaterThan(7_000);
    expect(beside(dry).length).toBeGreaterThan(10);
    expect(beside(wet).length / beside(dry).length).toBeGreaterThanOrEqual(0.8);
    expect(wet.places.length / dry.places.length).toBeGreaterThanOrEqual(0.8);
    for (const { pos } of wet.places) expect(toShore(wet, pos)).toBeGreaterThanOrEqual(5);
    // squares that the canal does not touch look exactly as they did
    const far = (map: GlobeMap) =>
      map.places.filter(({ pos }) => Math.abs(pos.y) > 70).map(({ slot, pos }) => [slot, pos]);
    expect(far(wet)).toEqual(far(dry));
  });

  it('has nobody beside a street between two ditches, and people at the next street', () => {
    const ditches = [4, -7].map((y) => box(-600, y, 600, y + 3));
    const streets = [-150, 0, 150].map((y) => ({ c: 'street' as const, p: [-500, y, 500, y] }));
    const map = mapOf({ roads: streets, water: ditches });
    expect(map.attribution).not.toBe('');
    expect(map.places.length).toBeGreaterThan(8);
    expect(map.places.filter(({ pos }) => Math.abs(pos.y) < 30)).toEqual([]);
  });

  it('keeps every ditch, however large the globe is and wherever the ditch leads', () => {
    const middles = Array.from({ length: 12 }, (_, i) => ({
      x: 260 * (i % 4) - 390,
      y: 260 * Math.floor(i / 4) - 260,
      i,
    }));
    const ditch = ({ x, y, i }: { x: number; y: number; i: number }, length: number, width: number): number[] => {
      const [c, s] = [Math.cos(i * 0.2618 + 0.05), Math.sin(i * 0.2618 + 0.05)];
      const corners = [
        [-length, -width],
        [length, -width],
        [length, width],
        [-length, width],
      ] as const;
      return corners.flatMap(([a, b]) => [x + (a * c - b * s) / 2, y + (a * s + b * c) / 2]);
    };
    const streets = every(-480, 480, 80).map((y) => ({ c: 'street' as const, p: [-600, y, 600, y] }));
    for (const radiusM of [600, 2000]) {
      const map = mapOf({ roads: streets, water: middles.map((m) => ditch(m, 200, 3)) }, MADRID, radiusM);
      const { water } = groundOf(map);
      for (const m of middles) {
        for (let t = -96; t <= 96; t += 4) {
          const [x, y] = [m.x + Math.cos(m.i * 0.2618 + 0.05) * t, m.y + Math.sin(m.i * 0.2618 + 0.05) * t];
          expect(water.inside(x, y) || water.borderDistance(x, y, 3) < 1.5, `${radiusM}: ditch ${m.i} at ${t}`).toBe(
            true,
          );
        }
      }
    }
  });

  it('is not mistaken for land when a corner lies a hair beside a line of the grid', () => {
    const half = 832;
    for (const hair of [0, 5.7e-14, -5.7e-14, 1e-9, -1e-9]) {
      const y = -256 + hair;
      const lake = new Areas([[310, y, 510, y, 510, -200, 310, -200]], half);
      for (const x of [320, 400, 500]) expect(lake.inside(x, -230)).toBe(true);
      for (const x of [300, 520, 700]) expect(lake.inside(x, -230)).toBe(false);
    }
  });

  it('leaves a small island empty', () => {
    const roads = [
      { c: 'street' as const, p: [-500, 170, 500, 170] },
      { c: 'path' as const, p: [-40, 170, -40, 30, 40, 30] },
    ];
    const island = (half: number): GlobeMap => {
      const [low, high] = [30 - half, 30 + half];
      const shore = [...box(-200, -100, 200, 140), -200, -100];
      return mapOf({ roads, water: [[...shore, -60, low, -60, high, 60, high, 60, low, -60, low]] });
    };
    const on = (map: GlobeMap) => map.places.filter(({ pos }) => pos.y < 140);
    const small = island(4.5);
    expect(small.attribution).not.toBe('');
    expect(walkable(small, { x: 50, y: 28 })).toBe(true);
    expect(on(small)).toEqual([]);
    expect(on(island(20)).length).toBeGreaterThan(0);
  });

  it('is kept away from on every phone in the same way', () => {
    const corner = cornerOf(2005, 1544);
    const packs = packsOf({ ...nothing, ...oldTown, water: canal }, corner, 400);
    expect(packs).toHaveLength(4);
    const map = buildGlobeMap(globeAt(corner, 400), packs);
    expect(map.places.length).toBeGreaterThan(50);
    expect(buildGlobeMap(globeAt(corner, 400), [...packs].reverse())).toEqual(map);
  });
});

describe('a village with one street', () => {
  // the cells of a globe of 400 m meet at 0 and at 70
  it.each([0, 2, 5, 35, 64, 70])('has somebody along the whole street, %s m beside the middle', (y) => {
    const village: Town = {
      roads: [{ c: 'street', p: [-500, y, 500, y] }],
      parks: [],
      water: [],
      buildings: [],
      spots: [],
    };
    const map = buildGlobeMap(globeAt(MADRID, 400), packsOf(village, MADRID, 400));
    expect(map.attribution).not.toBe('');
    const along = map.places.map(({ pos }) => pos.x).sort((a, b) => a - b);
    expect(along.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < along.length; i++) expect(along[i]! - along[i - 1]!).toBeLessThan(130);
    const ground = groundOf(map);
    for (const { pos } of map.places) {
      expect(ground.standable(pos.x, pos.y)).toBe(true);
      expect(Math.abs(pos.y - y)).toBeLessThan(6);
      expect(distance(pos, placesNear(map, pos, 300)[1]!.pos)).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('bad data', () => {
  it('is ignored piece by piece', () => {
    const [pack] = packsOf(town, MADRID, 800) as [AtlasPack];
    const bad = {
      ...pack,
      roads: [
        ...pack.roads,
        { c: 'street', p: [1, 2] },
        { c: 'river', p: [0, 0, 9, 9] },
        { c: 'path', p: [Number.NaN, 0, 5, 5] },
        { c: 'path', p: [0, 0, 5] },
      ],
      parks: [...pack.parks, [1, 1, 2, 2], [], [0, 0, Number.POSITIVE_INFINITY, 1, 1, 1]],
      buildings: [...pack.buildings, { h: 5, p: [0, 0, 1, 1] }, { h: Number.NaN, p: [0, 0, 1, 1, 2, 2] }],
      spots: [...pack.spots, { x: Number.NaN, y: 0, k: 'park' }],
    } as AtlasPack;
    expect(buildGlobeMap(globeAt(MADRID), [bad])).toEqual(madrid);
  });

  it('turns a region without roads into the invented meadow', () => {
    const sea: AtlasPack = {
      ...packsOf(town, MADRID, 800)[0]!,
      roads: [],
      parks: [],
      buildings: [],
      spots: [],
      water: [[-9000, -9000, 9000, -9000, 9000, 9000, -9000, 9000]],
    };
    const map = buildGlobeMap(globeAt(MADRID), [sea]);
    expect(map).toEqual(emptyGlobeMap(globeAt(MADRID)));
    expect(buildGlobeMap(globeAt(MADRID), [])).toEqual(map);
  });
});

describe('the invented meadow', () => {
  it('has paths, a pond, woods and places everywhere', () => {
    for (const radiusM of [200, 800, 2000]) {
      const map = emptyGlobeMap(globeAt(MADRID, radiusM));
      expect(map.attribution).toBe('');
      expect(map.roads.length).toBeGreaterThan(radiusM / 40);
      expect(map.roads.every((r) => r.c === 'path')).toBe(true);
      expect(map.water.length).toBeGreaterThan(0);
      expect(map.parks.length).toBeGreaterThan(0);
      const cells = (Math.PI * radiusM * radiusM) / 4900;
      expect(map.places.length).toBeGreaterThan(cells * 0.75);
      expect(map.places.some((p) => p.well)).toBe(true);
      expect(reach(map)).toBeLessThanOrEqual(radiusM);
    }
  });

  it('looks different for every family, and exists without a placed globe', () => {
    const a = emptyGlobeMap(globeAt(MADRID));
    expect(emptyGlobeMap({ ...globeAt(MADRID), salt: 'DwECAwQFBgcICQoLDA0ODw' }).roads).not.toEqual(a.roads);
    expect(emptyGlobeMap()).toEqual(emptyGlobeMap());
    expect(emptyGlobeMap().radiusM).toBe(BALANCE.reach.defaultGlobeM);
  });
});

describe('the largest globe', () => {
  it('is ready in a moment and has fewer cells than slot numbers', () => {
    const big = makeTown(2000, { dense: true });
    const packs = packsOf(big, MADRID, 2000);
    let map = madrid;
    const ms = timed(() => {
      map = buildGlobeMap(globeAt(MADRID, 2000), packs);
    });
    expect(ms).toBeLessThan(2000);
    expect(map.places.length).toBeGreaterThan(1800);
    expect(new Set(map.places.map((p) => p.slot)).size).toBe(map.places.length);
    expect(cellGrid(2000).across ** 2).toBeLessThan(4096);
  });
});
