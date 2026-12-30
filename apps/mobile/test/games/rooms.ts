/** Every place that a game has to fit into. */
import type { Room } from '../../src/games/room.ts';
import { roomOf } from '../../src/games/room.ts';

const SCREENS = {
  'the smallest phone': { width: 320, height: 568, above: 20, below: 0 },
  'a small phone with a bar below': { width: 360, height: 640, above: 24, below: 48 },
  'a usual phone': { width: 390, height: 844, above: 47, below: 34 },
  'a large phone': { width: 430, height: 932, above: 59, below: 34 },
  'a tablet': { width: 820, height: 1180, above: 24, below: 20 },
  'a large tablet that lies on its side': { width: 1180, height: 820, above: 24, below: 20 },
};
/** The meeting has a row of buttons above the game, and air below it. */
const ROW = 77;
const AIR = 16;

export const ROOMS: ReadonlyArray<[name: string, room: Room]> = Object.entries(SCREENS).flatMap(
  ([name, { width, height, above, below }]): Array<[string, Room]> => {
    const window = { width, height, above, below };
    const y = above + ROW;
    return [
      [name, roomOf({ origin: { x: 0, y: 0 }, width, height, window })],
      [`${name}, in a meeting`, roomOf({ origin: { x: 0, y }, width, height: height - y - below - AIR, window })],
    ];
  },
);
