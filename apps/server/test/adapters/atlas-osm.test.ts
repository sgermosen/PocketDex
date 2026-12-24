import { gzipSync } from 'node:zlib';
import type { AtlasPack, Vec2 } from '@game/core';
import { describe, expect, it } from 'vitest';
import { distanceToSegment, insideRing } from '../../src/atlas/geometry.ts';
import { convertOsm, OSM_ATTRIBUTION } from '../../src/atlas/osm/convert.ts';
import { overpassQuery } from '../../src/atlas/osm/query.ts';
import { buildingHeight, roadClass, speedLimit, spotKind } from '../../src/atlas/osm/rules.ts';
import type { Tags } from '../../src/atlas/osm/types.ts';
import { inventTown } from '../../src/atlas/synthetic/town.ts';
import { tileAt } from '../../src/atlas/tile.ts';
import { filledArea, networks, points } from './maps.ts';
import { rectangle, Village } from './osm-village.ts';

/** Somewhere in the sea near the equator, so that nobody looks for the village. */
const tile = tileAt(2040, 2050);
const [W, H] = [Math.round(tile.width), Math.round(tile.height)];
const convert = (village: Village, maxBytes?: number): Promise<AtlasPack> =>
  convertOsm(tile, village.elements, { now: 5, ...(maxBytes ? { maxBytes } : {}) });
const village = (): Village => new Village(tile);
/** Is a place in one of the areas, as the app fills them? */
const covers = (rings: number[][], x: number, y: number): boolean => rings.some((p) => insideRing({ x, y }, points(p)));

describe('what a child may walk on', () => {
  const cases: Array<[Tags, ReturnType<typeof roadClass>]> = [
    [{ highway: 'residential' }, 'street'],
    [{ highway: 'living_street', access: 'destination' }, 'street'],
    [{ highway: 'service' }, 'street'],
    [{ highway: 'service', service: 'alley' }, 'street'],
    [{ highway: 'pedestrian' }, 'path'],
    [{ highway: 'footway' }, 'path'],
    [{ highway: 'steps' }, 'path'],
    [{ highway: 'path', sac_scale: 'hiking' }, 'path'],
    [{ highway: 'cycleway', foot: 'designated' }, 'path'],
    [{ highway: 'track' }, 'path'],
    [{ highway: 'footway', access: 'private', foot: 'permissive' }, 'path'],
    [{ highway: 'tertiary', sidewalk: 'both' }, 'street'],
    [{ highway: 'tertiary', maxspeed: '30' }, 'street'],
    [{ highway: 'unclassified', maxspeed: '50' }, 'street'],
    // drawn, but creatures keep away
    [{ highway: 'motorway' }, 'major'],
    [{ highway: 'primary', sidewalk: 'both' }, 'major'],
    [{ highway: 'secondary_link' }, 'major'],
    [{ highway: 'tertiary' }, 'major'],
    [{ highway: 'tertiary', maxspeed: 'DE:urban' }, 'major'],
    [{ highway: 'unclassified' }, 'major'],
    [{ highway: 'unclassified', maxspeed: '50 mph', sidewalk: 'left' }, 'major'],
    [{ highway: 'residential', foot: 'no' }, 'major'],
    [{ highway: 'residential', motorroad: 'yes' }, 'major'],
    [{ highway: 'residential', maxspeed: '70' }, 'major'],
    // not on the map at all
    [{ highway: 'residential', access: 'private' }, undefined],
    [{ highway: 'service', service: 'driveway' }, undefined],
    [{ highway: 'service', service: 'parking_aisle' }, undefined],
    [{ highway: 'service', access: 'customers' }, undefined],
    [{ highway: 'footway', access: 'no' }, undefined],
    [{ highway: 'footway', access: 'yes', foot: 'private' }, undefined],
    [{ highway: 'footway', footway: 'crossing' }, undefined],
    [{ highway: 'footway', tunnel: 'yes' }, undefined],
    [{ highway: 'footway', indoor: 'yes' }, undefined],
    [{ highway: 'steps', conveying: 'yes' }, undefined],
    [{ highway: 'path', informal: 'yes' }, undefined],
    [{ highway: 'path', sac_scale: 'mountain_hiking' }, undefined],
    [{ highway: 'path', ford: 'stepping_stones' }, undefined],
    [{ highway: 'cycleway' }, undefined],
    [{ highway: 'bridleway' }, undefined],
    [{ highway: 'track', access: 'forestry' }, undefined],
    [{ highway: 'motorway', tunnel: 'yes' }, undefined],
    [{ highway: 'construction' }, undefined],
    [{ highway: 'proposed' }, undefined],
    [{ building: 'yes' }, undefined],
  ];
  it.each(cases)('%j is %s', (tags, expected) => {
    expect(roadClass(tags)).toBe(expected);
  });

  it('understands speed limits', () => {
    const limits: Array<[Tags, number | undefined]> = [
      [{ maxspeed: '30' }, 30],
      [{ maxspeed: '20 mph' }, 20 * 1.609],
      [{ maxspeed: 'walk' }, 7],
      [{ maxspeed: 'DE:zone:30' }, 30],
      [{ 'maxspeed:type': 'FR:zone30' }, 30],
      [{ 'source:maxspeed': 'ES:urban' }, 50],
      [{ maxspeed: 'RO:rural' }, 100],
      [{ maxspeed: 'signals' }, undefined],
      [{}, undefined],
    ];
    for (const [tags, limit] of limits) expect(speedLimit(tags)).toBe(limit);
  });

  it('knows public places from private ones', () => {
    const places: Array<[Tags, boolean, ReturnType<typeof spotKind>]> = [
      [{ leisure: 'playground' }, false, 'playground'],
      [{ leisure: 'playground', access: 'private' }, false, undefined],
      [{ leisure: 'playground', access: 'customers' }, false, undefined],
      [{ leisure: 'garden' }, false, undefined],
      [{ leisure: 'garden', name: 'Rose Garden' }, false, 'garden'],
      [{ leisure: 'garden', name: 'Rose Garden', fee: 'yes' }, false, undefined],
      [{ leisure: 'pitch' }, false, undefined],
      [{ leisure: 'pitch' }, true, 'sport'],
      [{ leisure: 'pitch', access: 'yes' }, false, 'sport'],
      [{ amenity: 'library' }, false, 'library'],
      [{ tourism: 'museum', fee: 'yes' }, false, 'museum'],
      [{ place: 'square' }, false, 'plaza'],
      [{ leisure: 'park' }, false, 'park'],
      [{ leisure: 'park', access: 'permit' }, false, undefined],
      [{ landuse: 'grass' }, false, undefined],
    ];
    for (const [tags, inPark, kind] of places) expect(spotKind(tags, inPark), JSON.stringify(tags)).toBe(kind);
  });
});

describe('the conversion', () => {
  it('makes an empty but valid pack from nothing', async () => {
    const pack = await convert(village());
    expect(pack).toMatchObject({
      id: tile.id,
      origin: tile.origin,
      roads: [],
      buildings: [],
      attribution: OSM_ATTRIBUTION,
      fetchedAt: 5,
    });
    expect(pack.attribution).toContain('© OpenStreetMap contributors');
    expect(pack.attribution).toContain('openstreetmap.org/copyright');
  });

  it('simplifies streets and keeps the places where they meet', async () => {
    const v = village()
      .way({ highway: 'residential' }, [100, 100], [150, 101], [200, 100], [250, 101])
      .way({ highway: 'residential' }, [250, 101], [300, 100], [400, 100])
      // meets the first street in the middle, one metre beside the simplified line
      .way({ highway: 'footway' }, [150, 101], [150, 200], [151, 300]);
    const { roads } = await convert(v);
    expect(roads).toHaveLength(2);
    const street = roads.find((r) => r.c === 'street')!;
    // both ways are one line now, without the points that change nothing
    expect(street.p).toEqual([100, 100, 150, 101, 400, 100]);
    expect(roads.find((r) => r.c === 'path')!.p).toEqual([150, 101, 151, 300]);
    expect(networks(await convert(v))).toHaveLength(1);
  });

  it('keeps children away from closed ground and railways', async () => {
    const v = village()
      .field({ amenity: 'school' }, [1000, 1000], 200, 200)
      .way({ highway: 'footway' }, [900, 1100], [1000, 1100], [1100, 1100], [1200, 1100], [1300, 1100])
      .node({ leisure: 'playground' }, [1100, 1105])
      .field({ landuse: 'industrial' }, [1000, 2000], 200, 200)
      .way({ highway: 'residential' }, [900, 2100], [1000, 2100], [1200, 2100], [1300, 2100])
      .way({ railway: 'rail' }, [3000, 1000], [3000, 2000])
      .way({ highway: 'path' }, [3004, 1000], [3004, 1500], [3050, 1500], [3050, 1600]);
    const pack = await convert(v);
    const paths = pack.roads.filter((r) => r.c === 'path').map((r) => r.p);
    expect(paths).toContainEqual([900, 1100, 1000, 1100]);
    expect(paths).toContainEqual([1200, 1100, 1300, 1100]);
    expect(paths).toContainEqual([3004, 1500, 3050, 1500, 3050, 1600]);
    expect(paths).toHaveLength(3);
    expect(pack.spots).toEqual([]);
    // the street through the factories stays visible as a big road
    expect(pack.roads.filter((r) => r.c === 'major').map((r) => r.p)).toEqual([[1000, 2100, 1200, 2100]]);
    expect(pack.roads.filter((r) => r.c === 'street')).toHaveLength(2);
  });

  it('puts parks together from pieces and leaves holes open', async () => {
    const v = village()
      .multipolygon({ leisure: 'park' }, [
        {
          role: 'outer',
          points: [
            [0, 1000],
            [300, 1000],
            [300, 1300],
          ],
        },
        {
          role: 'outer',
          points: [
            [0, 1000],
            [0, 1300],
            [300, 1300],
          ],
        },
        { role: 'inner', points: rectangle([100, 1100], 100, 100) },
      ])
      // not closed: a piece is missing
      .multipolygon({ leisure: 'park' }, [
        {
          role: 'outer',
          points: [
            [600, 1000],
            [900, 1000],
            [900, 1300],
          ],
        },
      ])
      .field({ leisure: 'garden' }, [2000, 2000], 30, 30)
      .field({ leisure: 'park', access: 'private' }, [2500, 2000], 300, 300);
    const { parks } = await convert(v);
    expect(parks).toHaveLength(1);
    expect(filledArea(parks[0]!)).toBe(300 * 300 - 100 * 100);
    expect(covers(parks, 50, 1050)).toBe(true);
    expect(covers(parks, 150, 1150)).toBe(false);
  });

  it('draws lakes with islands and rivers without an outline', async () => {
    const v = village()
      .multipolygon({ natural: 'water' }, [
        { role: 'outer', points: rectangle([500, 500], 400, 400) },
        { role: 'inner', points: rectangle([600, 600], 50, 50) },
      ])
      .way({ waterway: 'river', width: '20' }, [0, 700], [450, 700], [550, 700], [850, 700], [950, 700], [1500, 700])
      .way({ waterway: 'river', tunnel: 'yes' }, [0, 100], [500, 100]);
    const { water } = await convert(v);
    expect(covers(water, 520, 520)).toBe(true);
    expect(covers(water, 625, 625)).toBe(false);
    expect(covers(water, 200, 708)).toBe(true);
    expect(covers(water, 200, 713)).toBe(false);
    expect(covers(water, 200, 100)).toBe(false);
    // the lake itself and a river on each side of it
    expect(water).toHaveLength(3);
  });

  it('finds the sea from the coast line', async () => {
    // land in the north: walking west with the land on the right would be wrong, so the line runs east with land left
    const south = village()
      .way({ natural: 'coastline' }, [-200, 3000], [2000, 3100])
      .way({ natural: 'coastline' }, [2000, 3100], [W + 200, 3000])
      .way({ natural: 'coastline' }, ...rectangle([4000, 1000], 500, 500));
    const { water } = await convert(south);
    expect(water).toHaveLength(1);
    expect(covers(water, 100, 100)).toBe(true);
    expect(covers(water, W - 10, 10)).toBe(true);
    expect(covers(water, 100, 3500)).toBe(false);
    expect(covers(water, 4200, 1200)).toBe(false);

    const { water: west } = await convert(
      village().way({ natural: 'coastline' }, [2000, H + 300], [2100, 4000], [2000, -300]),
    );
    expect(covers(west, 100, 100)).toBe(true);
    expect(covers(west, 100, H - 100)).toBe(true);
    expect(covers(west, 3000, 4000)).toBe(false);

    const { water: onlyIsland } = await convert(
      village().way({ natural: 'coastline' }, ...rectangle([4000, 1000], 500, 500)),
    );
    expect(filledArea(onlyIsland[0]!)).toBeCloseTo(W * H - 500 * 500, -3);
    // two bays that touch opposite borders
    const { water: bays } = await convert(
      village()
        .way({ natural: 'coastline' }, [1000, -100], [1000, 500], [500, 500], [500, -100])
        .way({ natural: 'coastline' }, [5000, H + 100], [5000, H - 500], [5500, H - 500], [5500, H + 100]),
    );
    expect(covers(bays, 750, 200)).toBe(false);
    expect(covers(bays, 3000, 3000)).toBe(true);
    expect(covers(bays, 5250, H - 200)).toBe(false);
  });

  it('draws houses with their height, each in one tile only', async () => {
    const v = village()
      .field({ building: 'house' }, [100, 100], 12, 9)
      .field({ building: 'yes', height: '12.6 m' }, [200, 100], 20, 20)
      .field({ building: 'yes', 'building:levels': '4', 'roof:levels': '1' }, [300, 100], 20, 20)
      .field({ building: 'yes', height: "30'" }, [400, 100], 20, 20)
      .field({ building: 'shed' }, [500, 100], 3, 3)
      .field({ building: 'roof' }, [600, 100], 20, 20)
      .field({ building: 'yes' }, [W - 4, 300], 20, 20)
      .field({ building: 'yes' }, [W - 14, 400], 20, 20);
    const { buildings } = await convert(v);
    expect(buildings.map((b) => b.h)).toEqual([7, 13, 16, 9, 10]);
    expect(buildings[0]!.p).toEqual([100, 100, 112, 100, 112, 109, 100, 109]);
    expect(buildingHeight({ building: 'yes', height: '9999' }, 100)).toBe(250);
  });

  it('puts places where a child can stand', async () => {
    const v = village()
      .way({ highway: 'residential' }, [0, 100], [1000, 100])
      .way({ highway: 'primary' }, [0, 400], [1000, 400])
      .way({ highway: 'footway' }, [300, 100], [300, 395])
      // the entrance is on the street, not inside of the house
      .field({ building: 'yes', amenity: 'library' }, [100, 110], 30, 20)
      .node({ amenity: 'fountain' }, [304, 200])
      .node({ leisure: 'playground' }, [600, 130])
      // nothing leads there
      .node({ amenity: 'fountain' }, [600, 250])
      // too close to the big road
      .node({ leisure: 'fitness_station' }, [300, 392])
      // a park with a path in one corner
      .field({ leisure: 'park' }, [700, 110], 200, 200)
      .way({ highway: 'footway' }, [860, 100], [860, 200], [905, 200])
      .field({ natural: 'water' }, [760, 170], 80, 80)
      // the same playground a second time, as an outline
      .field({ leisure: 'playground' }, [590, 120], 20, 20);
    const pack = await convert(v);
    const byKind = (k: string): Vec2[] => pack.spots.filter((s) => s.k === k).map(({ x, y }) => ({ x, y }));
    expect(byKind('library')).toEqual([{ x: 115, y: 100 }]);
    expect(byKind('fountain')).toEqual([{ x: 304, y: 200 }]);
    expect(byKind('playground')).toEqual([{ x: 600, y: 130 }]);
    expect(byKind('sport')).toEqual([]);
    const [park] = byKind('park');
    expect(park!.x).toBe(860);
    expect(pack.spots).toHaveLength(4);
    for (const s of pack.spots) {
      expect(distanceToSegment(s.x, s.y, { x: 0, y: 400 }, { x: 1000, y: 400 })).toBeGreaterThanOrEqual(15);
      expect(covers(pack.water, s.x, s.y)).toBe(false);
    }
  });

  it('cuts everything at the border of the tile', async () => {
    const v = village()
      .way({ highway: 'residential' }, [-100, 100], [200, 100], [200, -100])
      .field({ leisure: 'park' }, [-100, 500], 300, 100)
      .way({ highway: 'residential' }, [-500, 100], [-400, 100]);
    const pack = await convert(v);
    expect(pack.roads.map((r) => r.p)).toEqual([[0, 100, 200, 100, 200, 0]]);
    expect(filledArea(pack.parks[0]!)).toBe(200 * 100);
  });
});

describe('a lake that is much bigger than the tile', () => {
  it('is cut out quickly, with the islands that are here and without those far away', async () => {
    const circle = (x: number, y: number, radius: number, corners: number): Array<[number, number]> =>
      Array.from({ length: corners + 1 }, (_, i) => {
        const turn = ((i % corners) / corners) * 2 * Math.PI;
        return [x + radius * Math.cos(turn), y + radius * Math.sin(turn)];
      });
    const islands: Array<{ role: 'inner'; points: Array<[number, number]> }> = [];
    for (let i = 0; i < 40; i++) {
      for (let k = 0; k < 40; k++)
        islands.push({ role: 'inner', points: circle(-30_000 + 1800 * i, -30_000 + 1800 * k, 60, 24) });
    }
    const v = village().multipolygon({ natural: 'water' }, [
      { role: 'outer', points: circle(5000, 5000, 40_000, 3000) },
      ...islands,
    ]);
    const { water } = await convert(v);
    expect(water).toHaveLength(1);
    const here = islands.filter(
      ({ points: [p] }) => p![0] > 0 && p![0] < tile.width && p![1] > 0 && p![1] < tile.height,
    );
    expect(here.length).toBeGreaterThan(20);
    const land = here.length * Math.PI * 60 ** 2;
    expect(Math.abs(filledArea(water[0]!) / (tile.areaKm2 * 1e6 - land) - 1)).toBeLessThan(0.001);
    expect(water[0]!.length / 2).toBeLessThan(here.length * 26 + 100);
  });
});

describe('a dense city', () => {
  /** The invented town as OpenStreetMap data, with twice as many houses and a path beside every street. */
  const metropolis = async (): Promise<Village> => {
    const source = await inventTown(tile);
    const v = village();
    const spread = [
      [0, 0],
      [9, 13],
    ] as const;
    const path = (p: number[], dx = 0, dy = 0): Array<[number, number]> => points(p).map((q) => [q.x + dx, q.y + dy]);
    for (const [dx, dy] of spread) {
      for (const { p, h } of source.buildings) {
        const ring = path(p, dx, dy);
        v.way({ building: 'yes', height: String(h) }, ...ring, ring[0]!);
      }
    }
    const highway = { major: 'primary', street: 'residential', path: 'footway' } as const;
    for (const { c, p } of source.roads) v.way({ highway: highway[c] }, ...path(p));
    for (const { c, p } of source.roads)
      if (c === 'street') v.way({ highway: 'footway', footway: 'sidewalk' }, ...path(p, 4, 4));
    return v;
  };

  it('stays below the size limit and gives up the smallest houses first', async () => {
    const v = await metropolis();
    const pack = await convert(v);
    const bytes = gzipSync(JSON.stringify(pack)).length;
    expect(bytes).toBeLessThanOrEqual(1_500_000);
    expect(bytes).toBeGreaterThan(1_200_000);
    const all = v.elements.flatMap((e) => (e.type === 'way' && e.tags?.building ? 1 : [])).length;
    expect(pack.buildings.length).toBeLessThan(all);
    expect(pack.buildings.length).toBeGreaterThan(20_000);
    const smallest = Math.min(...pack.buildings.map((b) => filledArea(b.p)));
    expect(smallest).toBeGreaterThan(20);
    // streets stay complete
    expect(networks(pack)[0]!.roads.length).toBeGreaterThan(5_000);

    const tiny = await convert(v, 200_000);
    expect(gzipSync(JSON.stringify(tiny)).length).toBeLessThanOrEqual(200_000);
    expect(tiny.roads.some((r) => r.c === 'street')).toBe(true);
  }, 60_000);

  it('gives up houses and streets, but never the lake and the park', async () => {
    const v = village()
      .field({ natural: 'water' }, [500, 500], 300, 300)
      .field({ leisure: 'park' }, [2000, 500], 300, 300);
    for (let i = 0; i < 400; i++)
      v.field({ building: 'yes' }, [100 + 20 * (i % 40), 2000 + 20 * Math.floor(i / 40)], 12, 12);
    v.way({ highway: 'residential' }, [100, 100], [3000, 100]);
    const pack = await convert(v, 10);
    expect(pack).toMatchObject({ roads: [], buildings: [] });
    expect([pack.water.length, pack.parks.length]).toEqual([1, 1]);
  });
});

describe('the question for the server', () => {
  it('asks for a whole tile with a margin and never for a place inside', () => {
    const query = overpassQuery(tile);
    expect(query).toMatch(/^\[out:json]\[timeout:60]\[bbox:(-?\d+\.\d{5},?){4}];/);
    const [south, west, north, east] = /bbox:([^\]]+)/.exec(query)![1]!.split(',').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    expect(south).toBeLessThan(tile.origin.lat);
    expect(tile.origin.lat - south).toBeCloseTo(100 / 111_320, 4);
    expect(west).toBeLessThan(tile.origin.lng);
    expect(east - west).toBeGreaterThan(360 / 4096);
    expect(north - south).toBeGreaterThan(tile.height / 111_320);
    expect(query.trim().endsWith('out geom qt;')).toBe(true);
    // the edge of the world has no other side
    expect(overpassQuery(tileAt(0, 2000))).toContain(',-180.00000,');
    expect(overpassQuery(tileAt(4095, 2000))).toMatch(/,180\.00000]/);
  });
});
