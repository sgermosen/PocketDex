import { gzipSync } from 'node:zlib';
import type { AtlasPack } from '@game/core';
import { atlasPacks } from '@game/core';
import { describe, expect, it } from 'vitest';
import { boxOf, distanceToSegment, Grid, insideRing } from '../../src/atlas/geometry.ts';
import { cellsPerTile } from '../../src/atlas/synthetic/lattice.ts';
import { inventTown, TOWN_ATTRIBUTION } from '../../src/atlas/synthetic/town.ts';
import type { Tile } from '../../src/atlas/tile.ts';
import { tileAt } from '../../src/atlas/tile.ts';
import { gapToRing, networks, points, roadGrid } from './maps.ts';

/** Every town is made once, because each takes a second. */
const towns = new Map<string, Promise<{ tile: Tile; pack: AtlasPack }>>();
const town = (x: number, y: number): Promise<{ tile: Tile; pack: AtlasPack }> => {
  const tile = tileAt(x, y);
  const known = towns.get(tile.id) ?? inventTown(tile).then((pack) => ({ tile, pack }));
  towns.set(tile.id, known);
  return known;
};
const London = await town(2046, 1361);
const [Madrid, North] = [await town(2005, 1543), await town(2200, 1100)];

/** Does this road leave the tile? Then it goes on in the next one. */
const touchesBorder = (p: number[], { width, height }: Tile): boolean =>
  points(p).some((q) => q.x <= 0 || q.y <= 0 || q.x >= Math.round(width) || q.y >= Math.round(height));

describe('the invented town', () => {
  it('is the same town every time, and another one next door', async () => {
    expect(JSON.stringify(await inventTown(London.tile)) === JSON.stringify(London.pack)).toBe(true);
    const { pack: next } = await town(2047, 1361);
    expect(next.buildings.slice(0, 50)).not.toEqual(London.pack.buildings.slice(0, 50));
  }, 60_000);

  it('is a valid pack in whole metres that says it is invented', () => {
    for (const { tile, pack } of [London, Madrid, North]) {
      expect(pack.id).toBe(tile.id);
      expect(pack.attribution).toBe(TOWN_ATTRIBUTION);
      const [w, h] = [Math.round(tile.width), Math.round(tile.height)];
      for (const p of [...pack.roads.map((r) => r.p), ...pack.parks, ...pack.water]) {
        expect(p.length % 2).toBe(0);
        const isInside = p.every((v, i) => Number.isInteger(v) && !Object.is(v, -0) && v >= 0 && v <= (i % 2 ? h : w));
        if (!isInside) expect.fail(`outside of the tile: ${p.join(' ')}`);
      }
      expect(pack.buildings.every((b) => b.p.length >= 8 && b.p.every(Number.isInteger) && b.h >= 2 && b.h <= 30)).toBe(
        true,
      );
    }
  });

  it('has everything a walk needs', () => {
    const { pack, tile } = London;
    for (const c of ['major', 'street', 'path'] as const) expect(pack.roads.some((r) => r.c === c)).toBe(true);
    const kinds = new Set(pack.spots.map((s) => s.k));
    expect([...kinds].sort()).toEqual([
      'fountain',
      'garden',
      'library',
      'museum',
      'park',
      'playground',
      'plaza',
      'sport',
    ]);
    expect(pack.buildings.length / tile.areaKm2).toBeGreaterThan(400);
    expect(pack.parks.length / tile.areaKm2).toBeGreaterThan(5);
    // the smallest globe has a radius of 400 m: there is somewhere to go from every front door
    const ways: number[] = [];
    for (let x = 500; x < tile.width - 500; x += 100) {
      for (let y = 500; y < tile.height - 500; y += 100) {
        ways.push(Math.min(...pack.spots.map((s) => Math.hypot(s.x - x, s.y - y))));
      }
    }
    expect(Math.max(...ways)).toBeLessThan(500);
    expect(ways.filter((way) => way > 400).length / ways.length).toBeLessThan(0.01);
  });

  it.each([
    ['London', London],
    ['Madrid', Madrid],
    ['the north', North],
  ])('connects all streets and reaches every spot (%s)', (_, { pack, tile }) => {
    const [main, ...others] = networks(pack);
    const connected = new Set(main!.roads);
    for (const group of others) {
      if (!group.roads.some((i) => touchesBorder(pack.roads[i]!.p, tile))) expect.fail('a street without connection');
      for (const i of group.roads) connected.add(i);
    }
    const all = pack.roads.length;
    expect(main!.roads.length / all).toBeGreaterThan(0.97);

    const roads = roadGrid(pack);
    for (const spot of pack.spots) {
      const box = boxOf([spot], 13);
      const near = [...roads.near(box)].filter((s) => distanceToSegment(spot.x, spot.y, s.a, s.b) <= 13);
      if (!near.some((s) => s.c !== 'major')) expect.fail(`no way to the ${spot.k} at ${spot.x}, ${spot.y}`);
      if (near.some((s) => s.c === 'major'))
        expect.fail(`the ${spot.k} at ${spot.x}, ${spot.y} is too close to a big road`);
    }
  });

  it.each([
    ['London', London],
    ['Madrid', Madrid],
  ])('keeps houses, streets and water apart (%s)', (_, { pack }) => {
    const roads = roadGrid(pack);
    const room = { major: 7, street: 4.5, path: 1.5 };
    const water = new Grid<ReturnType<typeof points>>(100);
    for (const p of pack.water) water.add(boxOf(points(p)), points(p));
    const houses = new Grid<{ index: number; ring: ReturnType<typeof points> }>(60);

    pack.buildings.forEach((building, index) => {
      const ring = points(building.p);
      for (const { c, a, b } of roads.near(boxOf(ring, 8))) {
        const gap = gapToRing(a, b, ring);
        if (gap < room[c]) expect.fail(`house ${ring[0]!.x}, ${ring[0]!.y} is only ${gap.toFixed(1)} m from a ${c}`);
      }
      for (const lake of water.near(boxOf(ring))) {
        if (ring.some((p) => insideRing(p, lake)))
          expect.fail(`house ${ring[0]!.x}, ${ring[0]!.y} stands in the water`);
      }
      for (const other of houses.near(boxOf(ring))) {
        const touches = ring.some((p, i) => gapToRing(p, ring[(i + 1) % ring.length]!, other.ring) < 0.1);
        // towers grow out of their church
        if (touches && pack.buildings[other.index]!.h < 20 && building.h < 20) {
          expect.fail(`two houses share a place at ${ring[0]!.x}, ${ring[0]!.y}`);
        }
      }
      houses.add(boxOf(ring), { index, ring });
    });
    for (const spot of pack.spots) {
      for (const { ring } of houses.near(boxOf([spot]))) expect(insideRing(spot, ring)).toBe(false);
      for (const lake of water.near(boxOf([spot]))) expect(insideRing(spot, lake)).toBe(false);
    }
  });

  it('goes on in the next tile, in all directions and where the net changes', async () => {
    /** Where roads cross the border, as shares of its length. */
    const crossings = ({ pack, tile }: typeof London, side: 'west' | 'east' | 'south' | 'north'): number[] => {
      const [w, h] = [Math.round(tile.width), Math.round(tile.height)];
      const along = side === 'west' || side === 'east' ? 'y' : 'x';
      const at = { west: 0, east: w, south: 0, north: h }[side];
      const ends = pack.roads.flatMap(({ p }) => {
        const line = points(p);
        return [line[0]!, line[line.length - 1]!].filter((q) => q[along === 'y' ? 'x' : 'y'] === at);
      });
      return ends.map((q) => q[along] / (along === 'y' ? h : w)).sort((a, b) => a - b);
    };
    const pairs = [
      [crossings(London, 'east'), crossings(await town(2047, 1361), 'west')],
      [crossings(London, 'north'), crossings(await town(2046, 1360), 'south')],
      [crossings(await town(4095, 1361), 'east'), crossings(await town(0, 1361), 'west')],
    ] as const;
    for (const [here, there] of pairs) {
      expect(here.length).toBeGreaterThan(15);
      for (const place of here) {
        const gap = Math.min(...there.map((other) => Math.abs(other - place)));
        if (gap * London.tile.width > 2)
          expect.fail(`a street ends at the border of the tile (${gap * London.tile.width} m)`);
      }
    }
    // a town further south has more neighbourhoods per tile: both sides share one straight street there
    expect(cellsPerTile(1563)).not.toBe(cellsPerTile(1564));
    const border = (pack: AtlasPack, y: number): number =>
      pack.roads.filter(({ p }) => points(p).every((q) => Math.abs(q.y - y) <= 1)).length;
    const [upper, lower] = [await town(1501, 1563), await town(1501, 1564)];
    expect(border(upper.pack, 0)).toBeGreaterThan(5);
    expect(border(lower.pack, Math.round(lower.tile.height))).toBeGreaterThan(5);
  }, 60_000);

  it('works for every latitude and stays small enough for a phone', async () => {
    for (const y of [0, 1, 300, 1109, 1110, 1700, 2048, 2500, 4095]) {
      const { pack } = await town(1300, y);
      expect(pack.buildings.length).toBeGreaterThan(50);
      expect(gzipSync(JSON.stringify(pack)).length).toBeLessThan(1_500_000);
    }
  }, 60_000);

  it('has names for its streets, on the streets and inside the square', () => {
    for (const { tile, pack } of [London, Madrid, North]) {
      const names = pack.names!;
      expect(names.length / tile.areaKm2).toBeGreaterThan(20);
      expect(new Set(names.map(({ t }) => t)).size).toBeGreaterThan(100);
      const roads = roadGrid(pack);
      for (const { c, t, x, y, a, l } of names) {
        expect(t).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
        expect([x, y, a, l].every(Number.isInteger)).toBe(true);
        const at = { x, y };
        const near = [...roads.near(boxOf([at], 5))].some((s) => s.c === c && distanceToSegment(x, y, s.a, s.b) < 5);
        if (!near) expect.fail(`${t} at ${x}, ${y} has no street`);
      }
    }
  });

  it('calls a long street the same on both sides of a border', async () => {
    const { pack: next, tile } = await town(2047, 1361);
    const atBorder = (pack: AtlasPack, low: number, high: number): Set<string> =>
      new Set(pack.names!.filter(({ c, x }) => c === 'major' && x > low && x < high).map(({ t }) => t));
    const here = atBorder(London.pack, London.tile.width - 900, Number.POSITIVE_INFINITY);
    const there = atBorder(next, 0, Math.min(900, tile.width));
    expect([...here].some((name) => there.has(name))).toBe(true);
  });

  it('has the tiles that the app asks for', () => {
    const center = { lat: 40.4168, lng: -3.7038 };
    const ids = atlasPacks(center, 2000);
    const tiles = ids.map((id) => tileAt(...(id.split('/').slice(1).map(Number) as [number, number])));
    expect(tiles.map((t) => t.id)).toEqual(ids);
    const holds = tiles.some(({ origin }) => origin.lat <= center.lat && origin.lng <= center.lng);
    expect(holds).toBe(true);
    for (const [x, y] of [
      [-1, 0],
      [0, 4096],
      [1.5, 3],
      [Number.NaN, 1],
    ] as const)
      expect(() => tileAt(x, y)).toThrow(RangeError);
  });
});
