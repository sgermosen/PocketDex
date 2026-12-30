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
});
