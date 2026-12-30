import type { AtlasPack, RoadClass } from '@game/core';
import { describe, expect, it } from 'vitest';
import { distanceToLine, insideRing } from '../../src/atlas/geometry.ts';
import { convertOsm } from '../../src/atlas/osm/convert.ts';
import { tileAt } from '../../src/atlas/tile.ts';
import { filledArea, points } from './maps.ts';
import { rectangle, Village } from './osm-village.ts';

const tile = tileAt(2040, 2050);
const [W, H] = [Math.round(tile.width), Math.round(tile.height)];
const village = (): Village => new Village(tile);
const convert = (v: Village): Promise<AtlasPack> => convertOsm(tile, v.elements, { now: 5 });
const covers = (rings: number[][], x: number, y: number): boolean => rings.some((p) => insideRing({ x, y }, points(p)));
const roadsOf = (pack: AtlasPack, c: RoadClass): number[][] => pack.roads.filter((r) => r.c === c).map((r) => r.p);
const circle = (x: number, y: number, radius: number): Array<[number, number]> =>
  Array.from({ length: 25 }, (_, i) => {
    const turn = ((i % 24) / 12) * Math.PI;
    return [x + radius * Math.cos(turn), y + radius * Math.sin(turn)];
  });
/** Rows of houses. */
const houses = (v: Village, x: number, y: number, count: number): Village => {
  for (let i = 0; i < count; i++)
    v.field({ building: 'house' }, [x + 25 * (i % 10), y + 30 * Math.floor(i / 10)], 10, 10);
  return v;
};

describe('closed ground', () => {
  it('ends a path exactly at the fence and keeps a street as a big road', async () => {
    const v = village()
      .way({ highway: 'residential' }, [900, 900], [900, 1100], [900, 2100])
      .field({ amenity: 'school' }, [1000, 1000], 200, 200)
      // one long straight piece whose middle lies outside of the school; the far end leads nowhere else
      .way({ highway: 'footway' }, [900, 1100], [2000, 1100])
      .node({ leisure: 'playground' }, [1100, 1105])
      .field({ landuse: 'industrial' }, [1000, 2000], 200, 200)
      .way({ highway: 'residential' }, [900, 2100], [2000, 2100]);
    const pack = await convert(v);
    expect(roadsOf(pack, 'path')).toEqual([[900, 1100, 1000, 1100]]);
    expect(pack.spots).toEqual([]);
    expect(roadsOf(pack, 'major')).toEqual([[1000, 2100, 1200, 2100]]);
    expect(roadsOf(pack, 'street')).toContainEqual([1200, 2100, 2000, 2100]);
  });

  it('is no part of a park, wherever it lies', async () => {
    const v = village()
      .way({ highway: 'residential' }, [900, 990], [2100, 990])
      .field({ leisure: 'park' }, [1000, 1000], 1000, 500)
      // somewhere inside, with a pond of its own
      .field({ amenity: 'kindergarten' }, [1200, 1200], 60, 40)
      .field({ natural: 'wetland' }, [1230, 1220], 60, 60)
      // half outside
      .field({ amenity: 'parking' }, [1900, 1100], 200, 50)
      // an L along the border
      .way(
        { landuse: 'cemetery' },
        ...([
          [1000, 1500],
          [1000, 1300],
          [1050, 1300],
          [1050, 1450],
          [1200, 1450],
          [1200, 1500],
          [1000, 1500],
        ] as const),
      );
    const { parks } = await convert(v);
    expect(parks).toHaveLength(1);
    const taken = 60 * 40 + (60 * 60 - 30 * 20) + 100 * 50 + (50 * 200 + 150 * 50);
    expect(filledArea(parks[0]!)).toBe(1000 * 500 - taken);
    for (const [x, y] of [
      [1230, 1210],
      [1250, 1230],
      [1280, 1270],
      [1950, 1125],
      [1025, 1400],
      [1150, 1475],
    ] as const) {
      expect(covers(parks, x, y), `${x}, ${y}`).toBe(false);
    }
    for (const [x, y] of [
      [1500, 1250],
      [1190, 1220],
      [1100, 1400],
      [1890, 1125],
      [1950, 1300],
    ] as const) {
      expect(covers(parks, x, y), `${x}, ${y}`).toBe(true);
    }
    // nothing of the car park outside has become a park
    expect(covers(parks, 2050, 1125)).toBe(false);
  });

  it('is not cut out twice when the park has a hole for it already', async () => {
    const school = rectangle([1300, 1200], 100, 100);
    const v = village()
      .multipolygon({ leisure: 'park' }, [
        { role: 'outer', points: rectangle([1000, 1000], 1000, 500) },
        { role: 'inner', points: school },
      ])
      .way({ amenity: 'school' }, ...school);
    const { parks } = await convert(v);
    expect(filledArea(parks[0]!)).toBe(1000 * 500 - 100 * 100);
    expect(covers(parks, 1350, 1250)).toBe(false);
  });

  it('in the very middle does not take the whole park away', async () => {
    const v = village()
      .way({ highway: 'residential' }, [900, 990], [1300, 990], [2100, 990])
      .way({ highway: 'footway' }, [1300, 990], [1300, 1490])
      .field({ leisure: 'park' }, [1000, 1000], 1000, 500)
      .field({ amenity: 'police' }, [1470, 1220], 60, 60)
      .field({ amenity: 'school' }, [3000, 1000], 500, 500)
      .field({ leisure: 'park' }, [3100, 1100], 100, 100);
    const { parks, spots } = await convert(v);
    expect(parks).toHaveLength(1);
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ k: 'park', x: 1300 });
  });
});

describe('a school that is only a point on the map', () => {
  it('keeps its playground, but the library next to it stays public', async () => {
    const v = village()
      .way({ highway: 'residential' }, [900, 1000], [2000, 1000])
      .node({ amenity: 'kindergarten' }, [1000, 1030])
      .field({ leisure: 'playground' }, [1010, 1010], 20, 20)
      .node({ amenity: 'library' }, [960, 1008])
      .field({ leisure: 'playground' }, [1200, 1010], 20, 20);
    const { spots } = await convert(v);
    expect(spots).toEqual([
      { x: 1210, y: 1020, k: 'playground' },
      { x: 960, y: 1008, k: 'library' },
    ]);
  });
});

describe('traffic', () => {
  it('makes railways and trams a border on the map, with nothing beside them', async () => {
    const v = village()
      .way({ highway: 'residential' }, [2500, 1200], [3500, 1200])
      .way({ railway: 'rail' }, [3000, 1000], [3000, 2000])
      .way({ railway: 'tram', tunnel: 'yes' }, [3200, 1000], [3200, 2000])
      .way({ highway: 'path' }, [3200, 1200], [3010, 1210], [3010, 1600])
      .node({ leisure: 'playground' }, [3008, 1500])
      .node({ leisure: 'playground' }, [3200, 1230]);
    const pack = await convert(v);
    expect(roadsOf(pack, 'major')).toEqual([[3000, 1000, 3000, 2000]]);
    expect(roadsOf(pack, 'path')).toHaveLength(1);
    expect(pack.spots.map((s) => [s.x, s.y])).toEqual([[3200, 1230]]);
  });

  it('leaves the island of a roundabout empty, but not a big round square', async () => {
    const ring = circle(1000, 1000, 30);
    const v = village()
      .way({ highway: 'tertiary', junction: 'roundabout' }, ...ring.slice(0, 13))
      .way({ highway: 'tertiary', junction: 'roundabout' }, ...ring.slice(12))
      .way({ highway: 'residential' }, [1030, 1000], [1300, 1000])
      .way({ leisure: 'garden', name: 'Round Garden' }, ...circle(1000, 1000, 24))
      .node({ amenity: 'fountain' }, [1000, 1000])
      .way({ highway: 'footway' }, [980, 1000], [1020, 1000])
      .way({ highway: 'residential', junction: 'circular' }, ...circle(2000, 1000, 120))
      .way({ leisure: 'park' }, ...circle(2000, 1000, 100))
      .way({ highway: 'footway' }, [1930, 1000], [2070, 1000]);
    const pack = await convert(v);
    expect(covers(pack.parks, 1000, 1010)).toBe(false);
    expect(covers(pack.parks, 2000, 1010)).toBe(true);
    expect(pack.parks).toHaveLength(1);
    expect(pack.spots.map((s) => s.k)).toEqual(['park']);
    expect(roadsOf(pack, 'path')).toEqual([[1930, 1000, 2070, 1000]]);
  });

  it('trusts an unknown street only where people live', async () => {
    const v = houses(village(), 1000, 1010, 40).way(
      { highway: 'unclassified' },
      [1000, 1000],
      [1200, 1000],
      [3000, 1000],
    );
    // a farm
    houses(v, 2800, 1010, 6);
    v.way({ highway: 'unclassified', sidewalk: 'no' }, [1000, 1140], [1200, 1140]);
    v.way({ highway: 'unclassified', 'sidewalk:both': 'no' }, [1000, 1145], [1200, 1145]);
    v.way({ highway: 'tertiary' }, [1000, 1150], [1200, 1150]);
    const pack = await convert(v);
    expect(roadsOf(pack, 'street')).toEqual([[1000, 1000, 1200, 1000]]);
    expect(roadsOf(pack, 'major')).toContainEqual([1200, 1000, 3000, 1000]);
    expect(roadsOf(pack, 'major')).toHaveLength(4);
  });
});

describe('ways that lead nowhere', () => {
  const street: Array<[number, number]> = [
    [900, 1000],
    [1000, 1000],
    [2000, 1000],
  ];

  it('are left out: scraps, courtyards and gated estates', async () => {
    const v = village()
      .way({ highway: 'residential' }, ...street)
      .way({ highway: 'footway' }, [1000, 1000], [1000, 1100])
      // a scrap of forty metres
      .way({ highway: 'footway' }, [1500, 1300], [1540, 1300])
      // an estate whose own road is private; nobody has written that on the paths
      .way({ highway: 'service', access: 'private' }, [2000, 1000], [2000, 2000])
      .way({ highway: 'footway' }, [2000, 2000], [2000, 2500], [2400, 2500])
      // behind a locked gate
      .way({ highway: 'footway' }, [1000, 1100], [1000, 1150], [1000, 1900])
      .node({ barrier: 'gate', access: 'private' }, [1000, 1150])
      .node({ leisure: 'playground' }, [1010, 1800]);
    const pack = await convert(v);
    expect(roadsOf(pack, 'path')).toEqual([[1000, 1000, 1000, 1150]]);
    expect(pack.spots).toEqual([]);
  });

  it('stay when they are a real walk, lie in a park, or go on in the next tile', async () => {
    const v = village()
      .way({ highway: 'residential' }, ...street)
      .way({ highway: 'path' }, [3000, 3000], [3000, 3400])
      .field({ leisure: 'park' }, [4000, 3000], 100, 100)
      .way({ highway: 'footway' }, [4020, 3020], [4080, 3020])
      .way({ highway: 'footway' }, [W - 20, 3000], [W + 30, 3000])
      // hiking trails that touch a private track
      .way({ highway: 'track', access: 'private' }, [6000, 1000], [6000, 1500])
      .way({ highway: 'path' }, [6000, 1500], [6000, 4500], [8000, 4500], [8000, 6000])
      // an open gate is no obstacle
      .way({ highway: 'footway' }, [1000, 1000], [1000, 1050], [1000, 1100])
      .node({ barrier: 'gate', foot: 'yes' }, [1000, 1050]);
    expect(roadsOf(await convert(v), 'path')).toHaveLength(5);
  });
});

describe('a mistake in the coast line', () => {
  const town = (): Village =>
    houses(village(), 1000, 1010, 40).way({ highway: 'residential' }, [900, 1000], [1300, 1000]);
  const islet = rectangle([5000, 5000], 100, 100);

  it('never puts a town under water', async () => {
    // a gap in the coast: only the islet is complete
    const gap = town()
      .way({ natural: 'coastline' }, [-200, 3000], [2000, 3100])
      .way({ natural: 'coastline' }, ...islet);
    expect((await convert(gap)).water).toEqual([]);
    // a pond drawn as an island, far away from any sea
    expect((await convert(town().way({ natural: 'coastline' }, ...islet))).water).toEqual([]);
    // land and water on the wrong sides
    const wrong = town().way({ natural: 'coastline' }, [-200, 3000], [W + 200, 3000]);
    expect(covers((await convert(wrong)).water, 1000, 1000)).toBe(false);
    const right = town().way({ natural: 'coastline' }, [W + 200, 3000], [-200, 3000]);
    const { water } = await convert(right);
    expect(covers(water, 1000, 1000)).toBe(false);
    expect(covers(water, 1000, H - 100)).toBe(true);
  });
});

describe('water', () => {
  it('is on the map however small it is', async () => {
    const v = village()
      .field({ leisure: 'park' }, [1000, 1000], 300, 300)
      .way({ highway: 'footway' }, [1000, 1150], [1300, 1150])
      // two metres across, between the path and the playground
      .field({ natural: 'water' }, [1099, 1153], 2, 2)
      .way({ natural: 'water' }, ...circle(1200, 1200, 6))
      .way({ waterway: 'ditch' }, [900, 1400], [1400, 1400])
      .way({ waterway: 'drain', tunnel: 'culvert' }, [900, 1500], [1400, 1500]);
    const { water } = await convert(v);
    expect(water).toHaveLength(3);
    const [pond, round, ditch] = water;
    expect(covers([pond!], 1100, 1154)).toBe(true);
    // the app leaves out everything below 40 square metres
    expect(filledArea(pond!)).toBeGreaterThanOrEqual(42);
    expect(filledArea(pond!)).toBeLessThan(80);
    // still round
    expect(round!.length / 2).toBeGreaterThan(7);
    expect(Math.abs(filledArea(round!) / (Math.PI * 36) - 1)).toBeLessThan(0.2);
    expect(covers([ditch!], 1150, 1400)).toBe(true);
    // the phones lose narrower bands when they put their map together
    expect(filledArea(ditch!)).toBeGreaterThan(500 * 4.5);
  });

  it('is there as well when it dries up in summer: after a storm it is back', async () => {
    const dry = { intermittent: 'yes' };
    const v = village()
      .field({ natural: 'water', ...dry }, [1000, 1000], 20, 20)
      .field({ landuse: 'basin', ...dry }, [1100, 1000], 20, 20)
      .way({ waterway: 'stream', ...dry }, [900, 1400], [1400, 1400]);
    const { water } = await convert(v);
    expect(water).toHaveLength(3);
    for (const [x, y] of [
      [1010, 1010],
      [1110, 1010],
      [1150, 1400],
    ] as const) {
      expect(covers(water, x, y), `${x}, ${y}`).toBe(true);
    }
  });

  it('is what people bathe in too: pools and bathing places where everybody walks, not in the gardens of others', async () => {
    const v = village()
      .way({ highway: 'residential' }, [900, 990], [1400, 990])
      .way({ highway: 'footway' }, [1500, 990], [1500, 1300])
      .field({ leisure: 'park' }, [1000, 1000], 300, 300)
      // in the park, beside the park, beside a path, beside a street
      .field({ leisure: 'swimming_pool' }, [1100, 1100], 25, 12)
      .field({ leisure: 'swimming_area' }, [1200, 1200], 30, 30)
      .field({ leisure: 'swimming_pool', access: 'private' }, [1304, 1100], 10, 5)
      .field({ leisure: 'swimming_pool' }, [1505, 1100], 10, 5)
      .field({ leisure: 'swimming_pool' }, [950, 980], 10, 5)
      // at a playground, away from every path
      .node({ leisure: 'playground' }, [1100, 960])
      .field({ leisure: 'swimming_pool' }, [1104, 955], 10, 5)
      // behind a house
      .field({ leisure: 'swimming_pool' }, [950, 950], 10, 5);
    const { water } = await convert(v);
    for (const [x, y] of [
      [1110, 1105],
      [1215, 1215],
      [1309, 1102],
      [1510, 1102],
      [955, 982],
      [1109, 957],
    ] as const) {
      expect(covers(water, x, y), `${x}, ${y}`).toBe(true);
    }
    expect(covers(water, 955, 952)).toBe(false);
    expect(water).toHaveLength(6);
  });

  it('is in a fountain, and whoever meets there stands beside it', async () => {
    const v = village()
      .way({ highway: 'residential' }, [900, 900], [900, 1000], [900, 1200])
      .way({ highway: 'footway' }, [900, 1000], [1100, 1000])
      .way({ highway: 'footway' }, [900, 1200], [1100, 1200])
      .way({ amenity: 'fountain' }, ...circle(1000, 1015, 8))
      // only a point on the map
      .node({ amenity: 'fountain' }, [1000, 1203]);
    const { water, spots } = await convert(v);
    expect(water).toHaveLength(2);
    expect(covers(water, 1000, 1015)).toBe(true);
    expect(covers(water, 1000, 1203)).toBe(true);
    expect(spots.map((s) => s.k)).toEqual(['fountain', 'fountain']);
    for (const { x, y } of spots) expect(covers(water, x, y), `${x}, ${y}`).toBe(false);
  });

  it('moves a place from the edge of a pond to the path', async () => {
    const v = village()
      .way({ highway: 'footway' }, [600, 1090], [1000, 1090])
      .field({ natural: 'water' }, [798, 1098], 4, 4)
      .node({ leisure: 'playground' }, [803, 1100])
      .node({ leisure: 'playground' }, [900, 1100]);
    expect((await convert(v)).spots).toEqual([
      { x: 803, y: 1090, k: 'playground' },
      { x: 900, y: 1100, k: 'playground' },
    ]);
  });

  it('has no path over a jetty', async () => {
    const v = village()
      .field({ natural: 'water' }, [1000, 1000], 300, 300)
      .way({ highway: 'residential' }, [900, 990], [1100, 990], [1400, 990])
      .way({ highway: 'footway', man_made: 'pier' }, [1100, 990], [1100, 1100]);
    const pack = await convert(v);
    expect(roadsOf(pack, 'path')).toEqual([]);
    for (const { p } of pack.roads) expect(distanceToLine({ x: 1100, y: 1100 }, points(p))).toBeGreaterThan(100);
  });
});
