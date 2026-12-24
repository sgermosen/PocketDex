/** A globe is small and stands anywhere on Earth, also where two days or two hemispheres meet. */
import { describe, expect, it } from 'vitest';
import type { LatLng, Vec2 } from '../src/index.ts';
import { atlasPacks, BALANCE, bearing, distance, latticeCells, project, ringOf, unproject } from '../src/index.ts';

const RAD = Math.PI / 180;
/** The exact length of a way on a round Earth, for comparison. */
function haversine(a: LatLng, b: LatLng): number {
  const h =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lng - a.lng) * RAD) / 2) ** 2;
  return 2 * 6_378_137 * Math.asin(Math.sqrt(h));
}
const PLACES: Array<[string, LatLng]> = [
  ['the equator', { lat: 0, lng: 0 }],
  ['Quito', { lat: -0.18, lng: -78.47 }],
  ['Munich', { lat: 48.14, lng: 11.58 }],
  ['Ushuaia', { lat: -54.8, lng: -68.3 }],
  ['Tromsø', { lat: 69.65, lng: 18.96 }],
  ['an island on the date line', { lat: -16.85, lng: 179.999 }],
];
const R = BALANCE.reach.maxGlobeM;
const edge = (degrees: number): Vec2 => ({ x: Math.sin(degrees * RAD) * R, y: Math.cos(degrees * RAD) * R });

describe.each(PLACES)('a globe in %s', (_, home) => {
  it('is flat enough: less than 1 % wrong at its edge', () => {
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const there = unproject(home, edge(degrees));
      expect(Math.abs(haversine(home, there) - R) / R).toBeLessThan(0.01);
      const back = project(home, there);
      expect(distance(back, edge(degrees))).toBeLessThan(0.01);
    }
  });

  it('crosses the date line without a jump', () => {
    const east = { lat: home.lat, lng: home.lng + 0.01 > 180 ? home.lng + 0.01 - 360 : home.lng + 0.01 };
    const { x, y } = project(home, east);
    expect(x).toBeCloseTo(0.01 * 111_320 * Math.cos(home.lat * RAD), 3);
    expect(y).toBe(0);
    expect(project(east, home).x).toBeCloseTo(-x, 3);
  });

  it('is covered by cells of the same size, without gaps', () => {
    const spacing = BALANCE.spawn.spacingM;
    const cells = latticeCells(home, { x: 0, y: 0 }, R, spacing);
    const expected = (Math.PI * (R + spacing * 0.71) ** 2) / spacing ** 2;
    expect(cells.length / expected).toBeGreaterThan(0.97);
    expect(cells.length / expected).toBeLessThan(1.03);
    expect(new Set(cells.map((c) => `${c.band} ${c.i} ${c.j}`)).size).toBe(cells.length);
    for (let degrees = 0; degrees < 360; degrees += 7) {
      const spot = { x: edge(degrees).x * 0.9, y: edge(degrees).y * 0.9 };
      expect(Math.min(...cells.map((c) => distance(c.pos, spot)))).toBeLessThan(spacing * 0.75);
    }
  });

  it('gives a cell the same name on two phones that stand apart', () => {
    const other = unproject(home, { x: -250, y: 180 });
    const name = (c: { band: number; i: number; j: number }) => `${c.band} ${c.i} ${c.j}`;
    const mine = new Map(latticeCells(home, { x: 0, y: 0 }, 300, 70).map((c) => [name(c), c.pos]));
    const shared = latticeCells(other, { x: 0, y: 0 }, 300, 70).filter((c) => mine.has(name(c)));
    expect(shared.length).toBeGreaterThan(20);
    for (const c of shared) {
      const place = project(home, unproject(other, c.pos));
      expect(distance(place, mine.get(name(c))!)).toBeLessThan(1);
    }
  });

  it('needs at most four map packs, and they are far bigger than a neighbourhood', () => {
    const packs = atlasPacks(home, R);
    expect(packs.length).toBeGreaterThan(0);
    expect(packs.length).toBeLessThanOrEqual(4);
    expect(new Set(packs).size).toBe(packs.length);
    expect(packs).toEqual(expect.arrayContaining(atlasPacks(home, 200)));
    for (const pack of packs) {
      const [zoom, x, y] = pack.split('/').map(Number);
      expect(zoom).toBe(12);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(4096);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(4096);
    }
  });
});

describe('directions and rings', () => {
  it('a compass starts in the north and turns to the right', () => {
    const at = { x: 5, y: 5 };
    const turn = (x: number, y: number) => bearing(at, { x: at.x + x, y: at.y + y });
    expect([turn(0, 9), turn(9, 0), turn(0, -9), turn(-9, 0), turn(-9, 9)]).toEqual([0, 90, 180, 270, 315]);
  });

  it('the rings end at a share of the radius, whatever the size of the globe', () => {
    const [inner, outer] = BALANCE.reach.ringEdges;
    for (const radius of [BALANCE.reach.minGlobeM, R]) {
      expect(
        [0, inner - 0.01, inner, outer - 0.01, outer, 1, 3].map((share) => ringOf(share * radius, radius)),
      ).toEqual([0, 0, 1, 1, 2, 2, 2]);
    }
  });
});
