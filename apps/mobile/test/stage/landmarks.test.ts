import type { GlobeMap } from '@game/globe';
import { buildGlobeMap, isDry, walkable } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { gatePlace, homePlace } from '../../src/stage/globe/places.ts';

/** A family that lives at a canal: a street, a strip of grass and ten metres of water. */
function quay(shoreM: number): GlobeMap {
  const center = { lat: 40.4168, lng: -3.7038 };
  const streets = [-300, -200, -100, 100, 200].map((y) => ({ c: 'street' as const, p: [-390, y, 390, y] }));
  const pack = {
    id: 'a test',
    origin: center,
    roads: streets,
    parks: [],
    water: [[-390, shoreM, 390, shoreM, 390, shoreM + 10, -390, shoreM + 10]],
    buildings: [],
    spots: [],
    attribution: 'a test',
    fetchedAt: 0,
  };
  return buildGlobeMap({ center, radiusM: 400, salt: 'AAECAwQFBgcICQoLDA0ODw' }, [pack]);
}

describe('the lantern of home and the gate', () => {
  it('stand away from water, because children run to them', () => {
    // the middle of the globe is at the edge of the water, in it, and a few steps away
    for (const shore of [1, -5, 4, -12]) {
      const map = quay(shore);
      expect(map.water).toHaveLength(1);
      const home = homePlace(map);
      const { pos } = gatePlace(map, home);
      for (const place of [home, pos]) {
        expect(walkable(map, place)).toBe(true);
        expect(isDry(map, place), `shore at ${shore}`).toBe(true);
      }
      expect(Math.hypot(home.x, home.y)).toBeLessThan(25);
    }
  });

  it('stand away from a drop, and the gate goes a few steps further when its usual place is none', () => {
    const map = quay(60);
    // everything within eleven metres of the lantern but the lantern itself, as between walls
    const home = homePlace(map);
    const ring = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return { x: home.x + Math.cos(a) * 8.5, y: home.y + Math.sin(a) * 8.5, r: 3 };
    });
    const steep: GlobeMap = { ...map, quiet: ring };
    expect(homePlace(steep)).toEqual(home);
    const { pos } = gatePlace(steep, home);
    expect(isDry(steep, pos)).toBe(true);
    expect(walkable(steep, pos)).toBe(true);
    expect(Math.hypot(pos.x - home.x, pos.y - home.y)).toBeCloseTo(12);
    // and nothing moves where the usual place is good
    const usual = gatePlace(map, home).pos;
    expect(Math.hypot(usual.x - home.x, usual.y - home.y)).toBeCloseTo(9);
  });
});
