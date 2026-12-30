import type { PropPlacement } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { nearby } from '../../src/stage/globe/nearby.ts';
import { ownLife } from '../../src/stage/scenes/scenery.ts';

/** Lamps along a street that leads to the north, one every ten metres. */
const street: PropPlacement[] = Array.from({ length: 30 }, (_, i) => ({
  id: 'garden-lamp',
  pos: { x: 0, y: i * 10 },
  y: 0,
  yaw: 0,
  size: 3,
}));

describe('the things around the player', () => {
  it('shows what is around, and lets only what is near move', () => {
    // the map counts to the north, the stage to the south
    const { seen, moving } = nearby(street, { x: 0, z: -100 }, 30);
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(22);
    expect(moving).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  });
  it('takes the nearest ones when the phone cannot do more', () => {
    expect(nearby(street, { x: 0, z: -100 }, 5)).toEqual({ seen: [8, 9, 10, 11, 12], moving: [8, 9, 10, 11, 12] });
    expect(nearby(street, { x: 0, z: 200 }, 5)).toEqual({ seen: [], moving: [] });
  });
});

describe('the own life of a thing', () => {
  it('is its clip, and nothing for a bench that has none', () => {
    expect(ownLife({ idle: 5 }, [1, 0, 2]).clip).toBe('idle');
    expect(ownLife({}, [1, 0, 2])).toEqual({});
  });
  it('begins at another time in every place, and always at the same one in the same place', () => {
    const times = street.map(({ pos }) => ownLife({ idle: 5 }, [pos.x, 0, -pos.y]).late!);
    expect(new Set(times).size).toBeGreaterThan(20);
    expect(Math.max(...times)).toBeLessThanOrEqual(1800);
    expect(ownLife({ idle: 5 }, [0, 0, -10]).late).toBe(times[1]);
  });
});
