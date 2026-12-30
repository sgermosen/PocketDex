import type { AtlasPack, QuietCircle } from '@game/core';
import { Rng, unproject } from '@game/core';
import type { GlobeMap } from '@game/globe';
import { buildGlobeMap, personalPlace } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { distanceToLine } from '../../src/atlas/geometry.ts';
import { convertOsm } from '../../src/atlas/osm/convert.ts';
import { dangerReach, wayReach } from '../../src/atlas/osm/rules.ts';
import type { Tags } from '../../src/atlas/osm/types.ts';
import { tileAt, toMetres } from '../../src/atlas/tile.ts';
import type { Danger } from './osm-hills.ts';
import { TOWN, townOf } from './osm-hills.ts';
import { Village } from './osm-village.ts';

const tile = tileAt(2040, 2050);
const village = (): Village => new Village(tile);
const convert = (v: Village): Promise<AtlasPack> => convertOsm(tile, v.elements, { now: 5 });
/** Metres from a place to the closest border of all circles, positive inside of one. */
const depth = (circles: readonly QuietCircle[] | undefined, x: number, y: number): number =>
  Math.max(...(circles ?? []).map((c) => c.r - Math.hypot(c.x - x, c.y - y)));

const GLOBES = 200;
/** Enough to count what is lost. */
const COMPARED = 50;
/** The same square without what this test is about: the map as it was before. */
const without = ({ quiet: _, ...pack }: AtlasPack): AtlasPack => pack;

interface Globe {
  map: GlobeMap;
  /** From the metres of the globe to those of the square. */
  back(pos: { x: number; y: number }): { x: number; y: number };
  middle: { x: number; y: number };
}
function* globesIn(pack: AtlasPack, count = COMPARED): Generator<Globe> {
  const rng = new Rng(3);
  for (let i = 0; i < count; i++) {
    const middle = { x: TOWN.left + rng.range(450, TOWN.size - 450), y: TOWN.bottom + rng.range(450, TOWN.size - 450) };
    const center = unproject(tile.origin, middle);
    const salt = `${String.fromCharCode(65 + (i % 26), 65 + Math.floor(i / 26))}AAAAAAAAAAAAAAAAAAAA`;
    const map = buildGlobeMap({ center, radiusM: 400, salt }, [pack]);
    yield { map, middle, back: (pos) => toMetres(tile, unproject(center, pos)) };
  }
}
const tooClose = (p: { x: number; y: number }, dangers: readonly Danger[]): string | undefined => {
  const danger = dangers.find(({ line, away }) => distanceToLine(p, line) < away);
  return danger && `${danger.name} at ${Math.round(p.x)}, ${Math.round(p.y)}`;
};

describe('a town on a hillside', () => {
  const { village: hills, dangers } = townOf(tile, 'hills');

  it(`has nobody close to a cliff, a wall, a weir, a dam, on a bridge or on steps, in ${GLOBES} globes`, async () => {
    const pack = await convert(hills);
    const found: string[] = [];
    for (const { map, back, middle } of globesIn(pack, GLOBES)) {
      expect(map.attribution).not.toBe('');
      for (const { pos } of map.places) found.push(...[tooClose(back(pos), dangers) ?? []].flat());
      // a family that stands right beside an edge: whoever comes to it does not
      const near = dangers.filter(({ line }) => Math.hypot(line[0]!.x - middle.x, line[0]!.y - middle.y) < 300);
      for (const [seed, { line }] of near.slice(0, 5).entries()) {
        const [{ x, y }] = line as [{ x: number; y: number }];
        const visitor = personalPlace(map, { x: x - middle.x, y: y - middle.y }, seed);
        found.push(...[tooClose(back(visitor), dangers) ?? []].flat());
      }
    }
    expect(found).toEqual([]);

    // the same globes with the rules of before: somebody waits at each kind of danger, and hardly any place was lost
    const before = new Set<string>();
    let [places, many] = [0, 0];
    for (const { map } of globesIn(pack)) places += map.places.length;
    for (const { map, back } of globesIn(without(pack))) {
      many += map.places.length;
      for (const { pos } of map.places) before.add(tooClose(back(pos), dangers)?.split(' at ')[0] ?? 'nothing');
    }
    for (const name of ['cliff', 'wall', 'weir', 'dam', 'bridge', 'steps', 'quarry']) expect(before).toContain(name);
    expect(many).toBeGreaterThan(5_000);
    expect(places / many).toBeGreaterThan(0.98);
  }, 120_000);

  it('gives only a few kilobytes more to the phone', async () => {
    const pack = await convert(hills);
    expect(pack.quiet!.length).toBeGreaterThan(1_000);
    expect(JSON.stringify(pack.quiet).length).toBeLessThan(JSON.stringify(without(pack)).length / 3);
  });
});

describe('a town without hills', () => {
  it('loses nothing but the places on its bridges and quays', async () => {
    const { village: flat, dangers } = townOf(tile, 'flat');
    const pack = await convert(flat);
    let [places, many] = [0, 0];
    for (const { map, back } of globesIn(pack)) {
      places += map.places.length;
      for (const { pos } of map.places) expect(tooClose(back(pos), dangers)).toBeUndefined();
    }
    for (const { map } of globesIn(without(pack))) many += map.places.length;
    expect(places / many).toBeGreaterThan(0.999);
  }, 120_000);

  it('has no word more in its map when nothing in it is dangerous', async () => {
    const v = village()
      .way({ highway: 'residential' }, [100, 100], [900, 100])
      .way({ barrier: 'wall' }, [100, 110], [900, 110])
      .way({ barrier: 'retaining_wall', height: '0.6' }, [100, 90], [900, 90])
      .way({ highway: 'footway', bridge: 'no' }, [500, 100], [500, 400])
      // a bridge of the railway, and a culvert far below
      .way({ railway: 'rail', bridge: 'yes' }, [100, 1000], [900, 1000])
      .way({ waterway: 'weir', tunnel: 'culvert' }, [300, 100], [310, 100]);
    expect(await convert(v)).not.toHaveProperty('quiet');
  });
});

describe('a village in the mountains', () => {
  it('keeps its streets when a sledge run goes round it on a forest road', async () => {
    const around = (tags: Tags): Village =>
      village()
        .way({ highway: 'track', ...tags }, [1000, 1000], [1600, 1000], [1600, 1500], [1000, 1500], [1000, 1000])
        .way({ highway: 'residential' }, [1000, 1200], [1500, 1200]);
    const pack = await convert(around({ 'piste:type': 'sled' }));
    expect(pack.roads).toEqual((await convert(around({}))).roads);
    expect(pack.roads.map(({ c }) => c).sort()).toEqual(['path', 'street']);
    expect(depth(pack.quiet, 1300, 1005)).toBeGreaterThan(0);
    expect(depth(pack.quiet, 1300, 1200)).toBeLessThan(0);
    // a slope that is drawn as an area is closed
    const slope = village()
      .field({ 'piste:type': 'downhill', area: 'yes' }, [1000, 1000], 600, 500)
      .way({ highway: 'residential' }, [900, 1200], [1500, 1200]);
    expect((await convert(slope)).roads.map(({ c }) => c).sort()).toEqual(['major', 'street']);
  });
});

describe('how far away nobody waits', () => {
  it.each<[Tags, number]>([
    [{ natural: 'cliff' }, 10],
    [{ natural: 'cliff', height: '1,5 m' }, 6],
    [{ natural: 'cliff', height: '0.8' }, 0],
    [{ natural: 'earth_bank' }, 6],
    [{ natural: 'earth_bank', height: "9'" }, 10],
    [{ barrier: 'retaining_wall' }, 10],
    [{ barrier: 'retaining_wall', height: '1.2' }, 6],
    [{ barrier: 'retaining_wall', height: '0.5 m' }, 0],
    [{ barrier: 'retaining_wall', height: 'high' }, 10],
    [{ waterway: 'dam' }, 10],
    // water runs over it, however low it is
    [{ waterway: 'weir', height: '0.5' }, 10],
    [{ waterway: 'weir', location: 'underground' }, 0],
    [{ landuse: 'quarry' }, 10],
    [{ man_made: 'mineshaft' }, 10],
    [{ man_made: 'pier' }, 6],
    [{ hazard: 'falling_rocks' }, 10],
    [{ hazard: 'animal_crossing' }, 0],
    [{ 'piste:type': 'downhill;sled' }, 10],
    [{ 'piste:type': 'nordic' }, 0],
    [{ highway: 'construction', construction: 'residential' }, 10],
    [{ highway: 'residential' }, 0],
    [{ barrier: 'wall', height: '3' }, 0],
    [{ natural: 'ridge' }, 0],
    // how far it goes down, in the units of other people
    [{ natural: 'cliff', height: '-8' }, 10],
    [{ barrier: 'retaining_wall', height: '40 cm' }, 0],
    [{ barrier: 'retaining_wall', height: '6 ft' }, 6],
    // it comes out of the ground here
    [{ amenity: 'parking_entrance', level: '-1' }, 6],
    [{ natural: 'cave_entrance', location: 'underground' }, 10],
    [{ barrier: 'retaining_wall', level: '-1' }, 0],
  ])('%o: %i metres', (tags, reach) => expect(dangerReach(tags)).toBe(reach));

  it.each<[Tags, number]>([
    [{ highway: 'steps' }, 3],
    [{ highway: 'footway', bridge: 'yes' }, 6],
    [{ highway: 'steps', bridge: 'boardwalk' }, 6],
    [{ highway: 'track', embankment: 'yes' }, 6],
    [{ highway: 'track', embankment: 'no', bridge: 'no' }, 0],
    [{ highway: 'residential' }, 0],
  ])('on a way, %o: %i metres', (tags, reach) => expect(wayReach(tags)).toBe(reach));
});

describe('the circles of an edge', () => {
  it('leave no gap on both sides, at every corner and at both ends', async () => {
    const line: Array<[number, number]> = [
      [1000, 1000],
      [1095, 1003],
      [1100, 1060],
      [1070, 1065],
      [1300, 1300],
    ];
    const { quiet } = await convert(village().way({ natural: 'cliff' }, ...line));
    const edge = line.map(([x, y]) => ({ x, y }));
    for (let x = 980; x < 1320; x += 1) {
      for (let y = 980; y < 1320; y += 1) {
        const away = distanceToLine({ x, y }, edge);
        if (away < 10) expect(depth(quiet, x, y), `${x}, ${y}`).toBeGreaterThan(0);
        if (away > 15) expect(depth(quiet, x, y), `${x}, ${y}`).toBeLessThan(0);
      }
    }
  });

  it('are there for a single place, an outline and the parts of a relation', async () => {
    const v = village()
      .node({ man_made: 'mineshaft' }, [500, 500])
      .field({ waterway: 'dam' }, [1000, 1000], 60, 40)
      .multipolygon({ man_made: 'pier' }, [
        {
          role: 'outer',
          points: [
            [2000, 2000],
            [2060, 2000],
            [2060, 2040],
            [2000, 2040],
            [2000, 2000],
          ],
        },
      ]);
    const { quiet } = await convert(v);
    expect(depth(quiet, 509, 500)).toBeGreaterThan(0);
    // the last side of the dam, and that of the pier, back to where they began
    expect(depth(quiet, 991, 1020)).toBeGreaterThan(0);
    expect(depth(quiet, 1995, 2020)).toBeGreaterThan(0);
  });

  it.each<[string, Tags]>([
    ['a dam with both of its slopes', { waterway: 'dam' }],
    ['a rock', { natural: 'cliff', area: 'yes' }],
    ['falling stones', { hazard: 'falling_rocks' }],
    ['a breakwater', { man_made: 'breakwater' }],
  ])('fill the inside of %s, and the path through the middle stays', async (_, tags) => {
    const [x, y, wide, high] = [1000, 1000, 300, 90];
    const pack = await convert(
      village()
        .field(tags, [x, y], wide, high)
        .way({ highway: 'residential' }, [900, 900], [900, 1045])
        .way({ highway: 'footway' }, [900, 1045], [1400, 1045]),
    );
    for (let dx = 0; dx <= wide; dx += 3)
      for (let dy = 0; dy <= high; dy += 3)
        expect(depth(pack.quiet, x + dx, y + dy), `${dx}, ${dy}`).toBeGreaterThan(0);
    for (const [px, py] of [
      [x - 16, y + 45],
      [x + wide + 16, y + 45],
      [x + 150, y + high + 16],
    ] as const)
      expect(depth(pack.quiet, px, py)).toBeLessThan(0);
    expect(pack.roads.some(({ c, p }) => c === 'path' && Math.max(...p) >= 1400)).toBe(true);
  });

  it('cost little for a whole mountainside where stones fall: big ones lie in its middle', async () => {
    const corners = Array.from({ length: 401 }, (_, i): [number, number] => {
      const [turn, r] = [(i / 400) * 2 * Math.PI, 1500 + 60 * Math.sin(i / 3)];
      return i === 400 ? [4500, 3000] : [3000 + Math.cos(turn) * r, 3000 + Math.sin(turn) * r];
    });
    const { quiet } = await convert(village().way({ hazard: 'falling_rocks' }, ...corners));
    // one metre after the other would be sixty thousand
    expect(quiet!.length).toBeLessThan(4_000);
    for (let r = 0; r < 1400; r += 37)
      expect(depth(quiet, 3000 + r * Math.cos(r), 3000 + r * Math.sin(r))).toBeGreaterThan(0);
  });

  it('leave no gap in a slanted dam that is just too wide for the circles of its border', async () => {
    for (const wide of [24, 29, 34, 41]) {
      const [ux, uy] = [Math.cos(0.6), Math.sin(0.6)];
      const at = (along: number, across: number): [number, number] => [
        1000 + ux * along - uy * across,
        1000 + uy * along + ux * across,
      ];
      const { quiet } = await convert(
        village().way({ waterway: 'dam' }, at(0, 0), at(150, 0), at(150, wide), at(0, wide), at(0, 0)),
      );
      for (let along = 0; along <= 150; along += 1.5)
        for (let across = 0; across <= wide; across += 1.5)
          expect(depth(quiet, ...at(along, across)), `${wide} m wide, at ${along}, ${across}`).toBeGreaterThan(0);
    }
  });

  it('fill a relation around its island, and nothing on top of a hill with cliffs all around', async () => {
    const ring = (x: number, y: number, size: number): Array<[number, number]> => [
      [x, y],
      [x + size, y],
      [x + size, y + size],
      [x, y + size],
      [x, y],
    ];
    const dam = await convert(
      village().multipolygon({ waterway: 'dam' }, [
        { role: 'outer', points: ring(1000, 1000, 200) },
        { role: 'inner', points: ring(1060, 1060, 80) },
      ]),
    );
    expect(depth(dam.quiet, 1030, 1100)).toBeGreaterThan(0);
    expect(depth(dam.quiet, 1100, 1100)).toBeLessThan(0);
    const hill = await convert(village().way({ natural: 'cliff' }, ...ring(1000, 1000, 200)));
    expect(depth(hill.quiet, 1100, 1100)).toBeLessThan(0);
    expect(depth(hill.quiet, 1100, 1192)).toBeGreaterThan(0);
  });

  it('meet at the seam when a cliff goes from one square into the next', async () => {
    const next = tileAt(2041, 2050);
    const w = tile.width;
    const inTile = (t: typeof tile, left: number): Promise<AtlasPack> =>
      convertOsm(
        t,
        new Village(t).way({ natural: 'cliff' }, [left - 300, 800], [left - 4, 830], [left + 280, 790]).elements,
        {
          now: 5,
        },
      );
    const [here, there] = [await inTile(tile, w), await inTile(next, 0)];
    const edge = [
      { x: -300, y: 800 },
      { x: -4, y: 830 },
      { x: 280, y: 790 },
    ];
    for (let x = -40; x <= 40; x++) {
      for (let y = 800; y < 850; y++) {
        if (distanceToLine({ x, y }, edge) >= 10) continue;
        // each square knows it for its own ground, whoever has only one of them too
        expect(x < 0 ? depth(here.quiet, w + x, y) : depth(there.quiet, x, y), `${x}, ${y}`).toBeGreaterThan(0);
      }
    }
  });

  it('are in both squares when they touch the seam, and in no other', async () => {
    const [w, h] = [Math.round(tile.width), Math.round(tile.height)];
    const v = village()
      .node({ natural: 'cave_entrance' }, [-8, 700])
      .node({ natural: 'cave_entrance' }, [w + 8, h + 8])
      .node({ natural: 'cave_entrance' }, [w + 40, 700]);
    expect((await convert(v)).quiet!.map(({ x, y }) => [x, y])).toEqual([
      [-8, 700],
      [w + 8, h + 8],
    ]);
  });

  it('move a public place along the path, away from the edge', async () => {
    const v = village()
      .way({ highway: 'footway' }, [600, 1000], [1000, 1000])
      .node({ leisure: 'playground' }, [800, 1004])
      .way({ natural: 'cliff' }, [806, 990], [806, 1020]);
    expect((await convert(v)).spots).toEqual([]);
    const far = village()
      .way({ highway: 'footway' }, [600, 1000], [1000, 1000])
      .node({ leisure: 'playground' }, [800, 1004])
      .way({ natural: 'cliff' }, [806, 1015], [806, 1050]);
    const [spot] = (await convert(far)).spots;
    expect(spot).toEqual({ x: 800, y: 1000, k: 'playground' });
  });
});
