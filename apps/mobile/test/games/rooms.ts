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

type Rooms = ReadonlyArray<[name: string, room: Room]>;
type Screen = (typeof SCREENS)[keyof typeof SCREENS];

function inMeeting({ width, height, above, below }: Screen, letters = 1): Room {
  const y = above + ROW;
  const window = { width, height, above, below };
  return roomOf({ origin: { x: 0, y }, width, height: height - y - below - AIR, window, letters });
}

export const ROOMS: Rooms = Object.entries(SCREENS).flatMap(([name, screen]): Array<[string, Room]> => {
  const { width, height, above, below } = screen;
  return [
    [name, roomOf({ origin: { x: 0, y: 0 }, width, height, window: { width, height, above, below } })],
    [`${name}, in a meeting`, inMeeting(screen)],
  ];
});

/** What Wick says needs more room there. 1.3 is the largest that many phones know, 2 the largest of all. */
export const LARGE_LETTERS: Rooms = Object.entries(SCREENS)
  .filter(([, { width }]) => width < 480)
  .flatMap(([name, screen]) =>
    [1.3, 2].map((letters): [string, Room] => [`${name}, in letters of ${letters}`, inMeeting(screen, letters)]),
  );
