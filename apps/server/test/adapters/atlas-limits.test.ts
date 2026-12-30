import { gzipSync } from 'node:zlib';
import type { AtlasPack } from '@game/core';
import { Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import { distanceToLine } from '../../src/atlas/geometry.ts';
import { convertOsm } from '../../src/atlas/osm/convert.ts';
import type { RoughPack } from '../../src/atlas/osm/limits.ts';
import { fitIntoLimit, MAX_COMPRESSED_BYTES } from '../../src/atlas/osm/limits.ts';
import { tileAt } from '../../src/atlas/tile.ts';
import { filledArea, networks } from './maps.ts';
import { Village } from './osm-village.ts';

const tile = tileAt(2040, 2050);
const village = (): Village => new Village(tile);
const convert = (v: Village, maxBytes?: number): Promise<AtlasPack> =>
  convertOsm(tile, v.elements, { now: 5, ...(maxBytes ? { maxBytes } : {}) });
const bytesOf = (pack: AtlasPack): number => gzipSync(JSON.stringify(pack)).length;
const count = (pack: AtlasPack, c: string): number => pack.roads.filter((r) => r.c === c).length;

describe('a dense city', () => {
  /** A box somewhere in a square kilometre, with odd numbers that cannot be compressed well. */
  const box = (rng: Rng, column: number, row: number, size: number): number[] => {
    const [x, y] = [column * 1000 + rng.int(0, 960), row * 1000 + rng.int(0, 960)];
    const [a, b] = [size + rng.int(0, 3), size + rng.int(0, 3)];
    return [x, y, x + a, y + rng.int(0, 2), x + a, y + b, x, y + b];
  };
  const rough = (buildings: AtlasPack['buildings']): RoughPack => ({
    id: tile.id,
    origin: tile.origin,
    roads: [{ c: 'street', p: [0, 0, 500, 0], sidewalk: false }],
    parks: [],
    water: [],
    buildings,
    spots: [],
    attribution: 'test',
    fetchedAt: 0,
  });

  it('stays below 1.5 MB and gives up the smallest houses of the fullest places first', async () => {
    const rng = new Rng(11);
    const sheds = Array.from({ length: 40 }, () => ({ h: 3, p: box(rng, 0, 0, 5) }));
    const full = Array.from({ length: 120_000 }, (_, i) => ({
      h: 9,
      p: box(rng, 1 + (i % 8), 1 + (i % 7), i % 30 ? 8 : 28),
    }));
    const pack = await fitIntoLimit(rough([...sheds, ...full]), tile);
    expect(MAX_COMPRESSED_BYTES).toBe(1_500_000);
    expect(bytesOf(pack)).toBeLessThanOrEqual(MAX_COMPRESSED_BYTES);
    expect(bytesOf(pack)).toBeGreaterThan(1_200_000);
    expect(pack.roads).toEqual([{ c: 'street', p: [0, 0, 500, 0] }]);
    // the lonely sheds and all big houses are still there
    expect(pack.buildings.filter((b) => b.h === 3)).toHaveLength(sheds.length);
    const big = (list: AtlasPack['buildings']): number => list.filter((b) => filledArea(b.p) > 700).length;
    expect(big(pack.buildings)).toBe(big(full));
    expect(pack.buildings.length).toBeLessThan(full.length);
  });

  it('keeps its streets when most houses have to go', async () => {
    const v = village();
    const rng = new Rng(5);
    const far = 15;
    // blocks of a hundred metres, with a path beside every street
    for (let i = 0; i <= far; i++) {
      const line = (at: (along: number) => [number, number]) => Array.from({ length: far + 1 }, (_, k) => at(k * 100));
      const highway = i % 5 ? 'residential' : 'primary';
      v.way({ highway }, ...line((along) => [i * 100, along])).way({ highway }, ...line((along) => [along, i * 100]));
      v.way({ highway: 'footway', footway: 'sidewalk' }, ...line((along) => [i * 100 + 4, along + rng.int(3, 90)]));
    }
    for (let i = 0; i < 20 * far * far; i++) {
      const [column, row] = [i % far, Math.floor(i / far) % far];
      const place: [number, number] = [column * 100 + rng.int(10, 60), row * 100 + rng.int(10, 60)];
      v.field({ building: 'yes', height: String(rng.int(3, 30)) }, place, rng.int(5, 30), rng.int(5, 30));
    }
    const all = await convert(v);
    const limit = Math.round(bytesOf(all) / 2);
    const pack = await convert(v, limit);
    expect(bytesOf(pack)).toBeLessThanOrEqual(limit);
    expect(pack.buildings.length).toBeGreaterThan(1000);
    expect(pack.buildings.length).toBeLessThan(all.buildings.length * 0.6);
    for (const c of ['major', 'street']) expect(count(pack, c)).toBe(count(all, c));
    // nothing falls apart: one net of streets, and the paths beside them
    expect(networks(pack)).toHaveLength(networks(all).length);
    const smallest = (list: AtlasPack['buildings']): number => Math.min(...list.map((b) => filledArea(b.p)));
    expect(smallest(pack.buildings)).toBeGreaterThan(smallest(all.buildings));
  });

  it('gives up paths before streets, and streets before big roads', async () => {
    const v = village();
    for (let i = 0; i < 120; i++) {
      const highway = (['primary', 'residential', 'footway'] as const)[i % 3]!;
      // all of them cross one street, so that everybody can get there
      v.way({ highway }, [100 + 20 * i, 90], [100 + 20 * i, 100], [103 + 20 * i, 300 + i], [97 + 20 * i, 600 + 7 * i]);
    }
    v.way({ highway: 'residential' }, ...Array.from({ length: 120 }, (_, i): [number, number] => [100 + 20 * i, 100]));
    const all = await convert(v);
    const some = await convert(v, Math.round(bytesOf(all) * 0.6));
    expect(count(some, 'major')).toBe(count(all, 'major'));
    expect(count(some, 'path')).toBe(0);
    expect(count(some, 'street')).toBeGreaterThan(0);
  });

  it('gives up houses and streets, but never the lake, the park and where nobody waits', async () => {
    const v = village()
      .field({ natural: 'water' }, [500, 500], 300, 300)
      .field({ leisure: 'park' }, [2000, 500], 300, 300);
    for (let i = 0; i < 400; i++)
      v.field({ building: 'yes' }, [100 + 20 * (i % 40), 2000 + 20 * Math.floor(i / 40)], 12, 12);
    v.way({ highway: 'residential' }, [100, 100], [3000, 100]).way({ natural: 'cliff' }, [100, 120], [3000, 120]);
    const pack = await convert(v, 10);
    expect(pack.quiet?.length).toBe((await convert(v)).quiet!.length);
    expect(pack).toMatchObject({ roads: [], buildings: [] });
    expect([pack.water.length, pack.parks.length]).toEqual([1, 1]);
  });

  it('gives up houses before the names of the streets, and no name stays where its street has gone', async () => {
    const v = village();
    for (let i = 0; i < 60; i++)
      v.way(
        { highway: 'residential', name: `Street of the ${i * 7919}` },
        [100, 100 + 40 * i],
        [900 + 3 * i, 100 + 40 * i],
      );
    v.way({ highway: 'primary', name: 'Broad Road' }, [100, 100], [100, 2460]);
    const rng = new Rng(3);
    for (let i = 0; i < 6_000; i++)
      v.field({ building: 'yes' }, [2000 + rng.int(0, 3000), rng.int(0, 5000)], rng.int(5, 30), rng.int(5, 30));
    const all = await convert(v);
    const some = await convert(v, Math.round(bytesOf(all) / 2));
    expect(some.buildings.length).toBeLessThan(all.buildings.length * 0.6);
    expect(some.names).toEqual(all.names);
    // so little room that not even the streets fit
    const { names = [], roads } = await convert(v, 900);
    expect(roads.length).toBeLessThan(all.roads.length);
    expect(new Set(names.flatMap(({ c, t }) => (c === 'major' ? [t] : [])))).toEqual(new Set(['Broad Road']));
    // every word lies on a street that is still there
    const lies = ({ c, x, y }: (typeof names)[number]): boolean =>
      roads.some(
        (r) =>
          r.c === c &&
          distanceToLine(
            { x, y },
            r.p.flatMap((_, i) => (i % 2 ? [] : [{ x: r.p[i]!, y: r.p[i + 1]! }])),
          ) < 6,
      );
    expect(names.length).toBeLessThan(all.names!.length);
    expect(names.filter((one) => !lies(one))).toEqual([]);
  });

  it('keeps the names of the old streets for walkers when only footpaths have to go', async () => {
    const v = village();
    const rng = new Rng(9);
    for (let i = 0; i < 20; i++) {
      const [y, corners] = [
        100 + 200 * i,
        Array.from({ length: 41 }, (_, k): [number, number] => [100 + 20 * k, 100 + 200 * i]),
      ];
      v.way({ highway: 'pedestrian', name: `Old Lane ${i}` }, ...corners);
      for (const [x] of corners) v.way({ highway: 'footway' }, [x, y], [x + rng.int(1, 9), y + rng.int(40, 150)]);
    }
    for (let i = 0; i < 3_000; i++)
      v.field({ building: 'yes' }, [2000 + rng.int(0, 3000), rng.int(0, 5000)], rng.int(5, 30), rng.int(5, 30));
    const all = await convert(v);
    const some = await convert(v, Math.round(bytesOf(all) / 3));
    expect(some.roads.length).toBeLessThan(all.roads.length * 0.8);
    expect(new Set(all.names!.map(({ t }) => t)).size).toBe(20);
    expect(some.names).toEqual(all.names);
  });
});
