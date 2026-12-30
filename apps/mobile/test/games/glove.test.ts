import { describe, expect, it } from 'vitest';
import { breathing } from '../../src/games/breathing.ts';
import { danceFloor } from '../../src/games/dance-floor.ts';
import { gloveSize, HAND, pointAt } from '../../src/games/glove.ts';
import { nursery } from '../../src/games/nursery.ts';
import type { Room, Spot } from '../../src/games/room.ts';
import { ROOMS } from './rooms.ts';

/** The glove hovers so far below the thing before it touches it, see ui/game/CoachMark. */
const LIFTED = 10;

/** Everything that lies close to the lower edge, with the size of what a finger may touch. */
const lowThings = (room: Room): Array<[at: Spot, size: number, small: boolean]> => {
  const { pad, padSize } = breathing(room);
  const { cushion, cushions } = nursery(6, room);
  const floor = danceFloor(4, room, false);
  return [
    [pad, padSize, false],
    [cushions[0], cushion, true],
    ...floor.buttons.map((button): [Spot, number, boolean] => [button, floor.button, true]),
  ];
};

describe.each(ROOMS)('the glove on %s', (_, room) => {
  it('points at the thing itself, also at the lower edge', () => {
    for (const [at, size, small] of lowThings(room)) {
      const finger = pointAt(at, gloveSize(small, room), room);
      expect(finger.x).toBe(at.x);
      expect(finger.y).toBeLessThanOrEqual(at.y);
      expect(at.y - finger.y).toBeLessThan(size / 2 - 4);
    }
  });

  it('is seen with its whole hand on a pad, also while it is lifted', () => {
    const { pad } = breathing(room);
    const glove = gloveSize(false, room);
    const wrist = pointAt(pad, glove, room).y + LIFTED + glove * HAND;
    expect(wrist).toBeLessThanOrEqual(room.screen.top + room.screen.height);
  });

  it('stays where it is when there is room below', () => {
    expect(pointAt(room.middle, gloveSize(false, room), room)).toEqual(room.middle);
  });
});
