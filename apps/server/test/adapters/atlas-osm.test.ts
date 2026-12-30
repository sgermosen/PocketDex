import type { AtlasPack, Vec2 } from '@game/core';
import { describe, expect, it } from 'vitest';
import { distanceToSegment, insideRing } from '../../src/atlas/geometry.ts';
import { convertOsm, OSM_ATTRIBUTION } from '../../src/atlas/osm/convert.ts';
import { cleanName, namesOn } from '../../src/atlas/osm/names.ts';
import { buildingHeight } from '../../src/atlas/osm/rules.ts';
import { tileAt } from '../../src/atlas/tile.ts';
import { filledArea, networks, points } from './maps.ts';
import { rectangle, Village } from './osm-village.ts';

/** Somewhere in the sea near the equator, so that nobody looks for the village. */
const tile = tileAt(2040, 2050);
const [W, H] = [Math.round(tile.width), Math.round(tile.height)];
const convert = (village: Village): Promise<AtlasPack> => convertOsm(tile, village.elements, { now: 5 });
const village = (): Village => new Village(tile);
/** Is a place in one of the areas, as the app fills them? */
const covers = (rings: number[][], x: number, y: number): boolean => rings.some((p) => insideRing({ x, y }, points(p)));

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
      .way({ highway: 'residential' }, [0, 100], [300, 100], [860, 100], [1000, 100])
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
    // on the path beside it, not in the basin
    expect(byKind('fountain')).toEqual([{ x: 300, y: 204 }]);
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

describe('the names of the streets', () => {
  const residential = (name: string) => ({ highway: 'residential', name });

  it('stand in the middle of the longest straight piece, turned as the street is', async () => {
    const v = village()
      .way(residential('Calle del Pez'), [100, 100], [200, 100], [200, 400])
      .way({ highway: 'primary', name: 'Gran Vía' }, [1000, 1000], [1300, 1300]);
    const { names } = await convert(v);
    expect(names).toEqual([
      { c: 'major', t: 'Gran Vía', x: 1150, y: 1150, a: 45, l: 424 },
      { c: 'street', t: 'Calle del Pez', x: 200, y: 250, a: 90, l: 300 },
    ]);
  });

  it('say it once for a street that the map has cut into many ways, and again every 400 metres', async () => {
    const v = village();
    // twenty blocks of a hundred metres, drawn now in one direction and now in the other, and a second lane beside it
    for (const y of [500, 512])
      for (let x = 100; x < 2100; x += 100) {
        const ends: Array<[number, number]> = [
          [x, y],
          [x + 100, y],
        ];
        v.way(residential('Long Street'), ...(x % 200 ? ends : ends.reverse()));
      }
    const names = (await convert(v)).names!;
    expect(names.map(({ x }) => x).sort((a, b) => a - b)).toEqual([300, 700, 1100, 1500, 1900]);
    expect(new Set(names.map(({ a }) => a))).toEqual(new Set([0]));
    // the one in the middle has the most room
    expect(names[0]).toMatchObject({ x: 1100, l: 2000 });
  });

  it('never stand on their head, whichever way the street was drawn', () => {
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const [x, y] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
      const line = [
        { x: 1000, y: 1000 },
        { x: 1000 + 200 * x, y: 1000 + 200 * y },
      ];
      const [name] = namesOn([{ c: 'street', name: 'Round Street', line }], { width: 2000, height: 2000 });
      expect(name!.a).toBeGreaterThan(-90);
      expect(name!.a).toBeLessThanOrEqual(90);
      expect((((name!.a - degrees) % 180) + 180) % 180).toBe(0);
      expect(Object.is(name!.a, -0)).toBe(false);
    }
  });

  it('lie on the street and inside the square, also where it bends and where the square ends', async () => {
    const arc = Array.from({ length: 41 }, (_, i): [number, number] => [
      3000 + 800 * Math.cos(i / 20),
      3000 + 800 * Math.sin(i / 20),
    ]);
    const v = village()
      .way(residential('Bent Street'), ...arc)
      .way(residential('Border Street'), [-80, 700], [400, 700]);
    const names = (await convert(v)).names!;
    for (const { t, x, y } of names) {
      if (t === 'Border Street') expect([x, y]).toEqual([200, 700]);
      else expect(Math.abs(Math.hypot(x - 3000, y - 3000) - 800)).toBeLessThan(3);
    }
    expect(new Set(names.map(({ t }) => t)).size).toBe(2);
  });

  it('are those that have a sign at the corner: no railway, no path in the woods, no way that is private', async () => {
    const v = village()
      .way({ railway: 'tram', name: 'Line 3' }, [100, 100], [900, 100])
      .way({ highway: 'path', name: 'Fox Trail' }, [100, 200], [900, 200])
      .way({ highway: 'residential', access: 'private', name: 'Private Road' }, [100, 300], [900, 300])
      .way({ highway: 'residential' }, [100, 400], [900, 400])
      .way({ highway: 'residential', 'name:en': 'High Street', name: 'Calle Mayor' }, [100, 500], [900, 500])
      .way({ highway: 'pedestrian', name: 'Old Lane' }, [100, 600], [900, 600]);
    const names = (await convert(v)).names!;
    expect(names.map(({ c, t }) => [c, t])).toEqual([
      ['street', 'Calle Mayor'],
      ['path', 'Old Lane'],
    ]);
  });

  it('have no list when there is none, as every older square', async () => {
    expect(await convert(village().way({ highway: 'residential' }, [100, 100], [900, 100]))).not.toHaveProperty(
      'names',
    );
  });

  it('are cut and cleaned, because anybody can write anything into the map', () => {
    expect(cleanName('  Calle \n de\tla   Luna ')).toBe('Calle de la Luna');
    expect(cleanName('Cafe\u0301 Street')).toBe('Caf\u00e9 Street');
    // marks that turn the direction of writing, invisible ones, a bell and half of a letter
    expect(cleanName('\u202eteertS\u202c\u2066 A\u200b\u0007\ufeff\ud83d')).toBe('teertS A');
    for (const nothing of ['', ' ', '\n', '\u202e', '🐸🐸🐸', '---', '\u0301\u0301'])
      expect(cleanName(nothing)).toBeNull();
    expect(cleanName('Οδός Ερμού')).toBe('Οδός Ερμού');
    expect(cleanName(`a${'\u0301'.repeat(200)}b`)!.length).toBeLessThan(7);
    const long = cleanName('Avenue of the Hundred Thousand Letters '.repeat(2_600))!;
    expect(long).toBe('Avenue of the Hundred Thousand Letters…');
    expect(cleanName('x'.repeat(100_000))).toHaveLength(40);
    // no letter is cut in half
    expect(cleanName('𝕬'.repeat(100))).toBe(`${'𝕬'.repeat(39)}…`);
  });

  it('do no harm to the server and to the square, whatever they say', async () => {
    const nasty = [
      'x'.repeat(100_000),
      '',
      '🐸'.repeat(50_000),
      'Two\nLines',
      '\u202eBackwards',
      '","p":[',
      '__proto__',
    ];
    const v = village();
    nasty.forEach((name, i) => {
      v.way(residential(name), [100, 100 + 50 * i], [900, 100 + 50 * i]);
    });
    const pack = await convert(v);
    expect(pack.roads).toHaveLength(nasty.length);
    const names = (JSON.parse(JSON.stringify(pack)) as AtlasPack).names!;
    expect(names.map(({ t }) => t).sort()).toEqual(
      ['","p":[', '__proto__', 'Backwards', 'Two Lines', `${'x'.repeat(39)}…`].sort((a, b) => (a < b ? -1 : 1)),
    );
  });
});
