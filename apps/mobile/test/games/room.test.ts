import { describe, expect, it } from 'vitest';
import { breathing } from '../../src/games/breathing.ts';
import { danceFloor } from '../../src/games/dance-floor.ts';
import { nursery } from '../../src/games/nursery.ts';
import { roomOf } from '../../src/games/room.ts';
import { sky } from '../../src/games/sky.ts';
import { hang } from '../../src/games/strings.ts';
import { ROOMS } from './rooms.ts';

it.each(ROOMS)('hands play in the lower third of %s', (_, { height, hands }) => {
  expect(hands.top).toBe(Math.round((height * 2) / 3));
  expect(hands.bottom).toBeLessThanOrEqual(height);
});

/** The box begins below the row of buttons of the meeting. */
const Y = 77;
const WINDOWS = {
  'the smallest phone': { width: 320, height: 568 },
  'a usual phone': { width: 390, height: 844 },
  'half a tablet': { width: 410, height: 1180 },
  'a tablet': { width: 820, height: 1180 },
  'half a phone': { width: 390, height: 400 },
};

describe.each(Object.entries(WINDOWS))('when the window becomes %s in the middle of a game', (_, now) => {
  it.each(Object.entries(WINDOWS))('and the box is still as large as in %s, everything keeps a size', (_, before) => {
    const { width, height } = before;
    const window = { ...now, above: 0, below: 0 };
    const room = roomOf({ origin: { x: 0, y: Y }, width, height: height - Y, window });
    const lanterns = hang(7, room, false);
    const floor = danceFloor(7, room, false);
    const cradle = nursery(11, room);
    const bubbles = sky(21, true, room);
    const paper = breathing(room);
    const sizes = {
      lantern: lanterns.size,
      again: lanterns.button,
      arrow: floor.button,
      step: floor.slot,
      cradle: cradle.cradle,
      cord: cradle.cord,
      star: cradle.star,
      bubble: bubbles.size,
      bulb: bubbles.bulb,
      pad: paper.padSize,
      small: paper.small,
      large: paper.large,
    };
    for (const [name, size] of Object.entries(sizes)) expect(size, name).toBeGreaterThan(0);
  });
});
