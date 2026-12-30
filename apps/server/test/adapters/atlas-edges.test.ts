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
