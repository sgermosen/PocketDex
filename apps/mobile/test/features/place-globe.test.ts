import type { LatLng } from '@game/core';
import { atlasPacks, BALANCE, project } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Direction } from '../../src/features/place-globe/placing.ts';
import {
  GLASS_SHARE,
  MOST_SQUARES,
  minutesToEdge,
  moved,
  ownEdge,
  placeAt,
  scaleFor,
  squaresFor,
  step,
} from '../../src/features/place-globe/placing.ts';

const MUNICH: LatLng = { lat: 48.2, lng: 11.6 };
const PHONE = { width: 358, height: 400 };
const { minGlobeM, defaultGlobeM, maxGlobeM } = BALANCE.reach;

describe('the glass on the map', () => {
  it('always has the same size on the screen, however large the globe is', () => {
    for (const radiusM of [minGlobeM, defaultGlobeM, maxGlobeM])
      expect(2 * radiusM * scaleFor(radiusM, 358)).toBeCloseTo(358 * GLASS_SHARE);
  });

  it('says how long a family walks to the edge', () => {
    expect([minGlobeM, defaultGlobeM, maxGlobeM].map(minutesToEdge)).toEqual([4, 16, 40]);
  });

  it('knows whose rules end earlier', () => {
    expect(ownEdge(800, 400)).toBe(400);
    expect(ownEdge(800, 800)).toBeNull();
    expect(ownEdge(400, 800)).toBeNull();
  });
});

describe('moving the map', () => {
  const scale = scaleFor(defaultGlobeM, 358);

  it('looks further to the west when a finger pushes it to the right, and further to the north when it is pulled down', () => {
    const middle = moved({ x: 0, y: 0 }, 50, 30, scale);
    expect(middle.x).toBeCloseTo(-50 / scale);
    expect(middle.y).toBeCloseTo(30 / scale);
  });

  it.each<[Direction, number, number]>([
    ['north', 0, 200],
    ['east', 200, 0],
    ['south', 0, -200],
    ['west', -200, 0],
  ])('an arrow to the %s goes a quarter of the way to the edge', (direction, x, y) => {
    const { x: east, y: north } = project(MUNICH, step(MUNICH, direction, defaultGlobeM));
    expect(east).toBeCloseTo(x);
    expect(north).toBeCloseTo(y);
  });

  it('goes on behind the 180th meridian, and stops where the map ends', () => {
    const taveuni = { lat: -16.85, lng: 179.999 };
    const further = step(taveuni, 'east', maxGlobeM);
    expect(further.lng).toBeLessThan(-179.99);
    expect(project(taveuni, further).x).toBeCloseTo(maxGlobeM / 4);
    const back = step(further, 'west', maxGlobeM);
    expect(back.lng).toBeCloseTo(taveuni.lng);
    expect(placeAt({ lat: 84.99, lng: 0 }, { x: 0, y: 5_000 }).lat).toBe(85);
  });
});

describe('the squares that can be seen', () => {
  it('begin with the one in the middle, and always hold the whole globe', () => {
    for (const center of [MUNICH, { lat: 0.5, lng: -20.5 }, { lat: 60.2, lng: 24.9 }, { lat: -16.85, lng: 179.999 }])
      for (const radiusM of [minGlobeM, defaultGlobeM, maxGlobeM]) {
        const ids = squaresFor(center, radiusM, PHONE);
        expect(ids[0]).toBe(atlasPacks(center, 1)[0]);
        expect(ids).toEqual(expect.arrayContaining(atlasPacks(center, radiusM)));
        expect(ids.length).toBeLessThanOrEqual(MOST_SQUARES);
      }
  });

  it('are not more than the window shows', () => {
    // in the middle of a square nothing but this square can be seen
    const [z, x, y] = atlasPacks(MUNICH, 1)[0]!.split('/').map(Number) as [number, number, number];
    const n = 2 ** z;
    const latOf = (row: number): number => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / n))) * 180) / Math.PI;
    const middle = { lat: latOf(y + 0.5), lng: ((x + 0.5) / n) * 360 - 180 };
    expect(squaresFor(middle, defaultGlobeM, PHONE)).toEqual([`${z}/${x}/${y}`]);
    // a wide window looks to both sides and not up and down
    const wide = squaresFor(middle, maxGlobeM, { width: 1200, height: 400 });
    expect([...wide].sort()).toEqual([x - 1, x, x + 1].map((column) => `${z}/${column}/${y}`));
  });

  it('are none before the window has a size', () => {
    expect(squaresFor(MUNICH, defaultGlobeM, { width: 0, height: 0 })).toEqual([]);
  });

  it('stay few in the far north, where every square is small', () => {
    const ids = squaresFor({ lat: 78.22, lng: 15.65 }, maxGlobeM, { width: 768, height: 900 });
    expect(ids).toHaveLength(MOST_SQUARES);
    expect(ids[0]).toBe(atlasPacks({ lat: 78.22, lng: 15.65 }, 1)[0]);
  });
});
