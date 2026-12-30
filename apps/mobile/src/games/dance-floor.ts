/** Where everything of copycat lies. No React: a test looks at every row in every room. */
import type { Room, Spot } from './room.ts';
import { HEAD } from './room.ts';

export interface DanceFloor {
  /** Width of one arrow button, and the height of its moulded edge. */
  button: number;
  thick: number;
  /** Middles of the faces of the arrow buttons: up, right, down, left. */
  buttons: readonly Spot[];
  /** What was danced already lies here, one patch for every step. */
  slot: number;
  slots: readonly Spot[];
  /** Middle of the button that shows everything again, and its width. */
  again: Spot;
  other: number;
  /** Where the arrows dance around the creature: up, right, down, left. And how large they are. */
  stages: readonly Spot[];
  dancer: number;
}

const GAP = 8;
const EDGE = 8;
/** The felt around the four buttons. */
export const MAT = 7;
const LEAST = 56;
const REACH = 520;
const DANCER = 96;

export function danceFloor(
  steps: number,
  { width, height, top, hands, middle, scale }: Room,
  leftHanded: boolean,
): DanceFloor {
  const button = Math.round(Math.max(LEAST, 62 * scale));
  const thick = button >= 72 ? 7 : 5;
  // left and right lie between the other two, so that all four are close to one thumb
  const beside = button + GAP;
  const above = (button + thick + GAP) / 2;

  // away from the thumb that plays. On a narrow phone the four arrows make room for it
  const other = Math.round(LEAST * Math.max(1, scale));
  const again = { x: EDGE + other / 2, y: hands.bottom - other / 2 - thick };
  const least = again.x + other / 2 + GAP + MAT + beside + button / 2;
  const pad = Math.max(middle.x, least);
  const y = hands.bottom - thick - button / 2 - above;
  const mirror = ({ x, y }: Spot): Spot => (leftHanded ? { x: width - x, y } : { x, y });

  const room = Math.min(width, REACH * Math.max(1, scale)) - EDGE * 2;
  const slot = Math.round(Math.min(36 * Math.max(0.9, scale), room / steps - 4));
  // in the middle of what is free above the buttons; on a very small phone it moves up a little
  const free = y - above - button / 2 - MAT - 3 - hands.top;
  const row = hands.top + Math.min(free / 2, free - slot / 2);
  const wide = slot + 4;

  const far = { x: Math.min(width * 0.35, 190 * scale), y: Math.min(height * 0.165, 190 * scale) };
  const dancer = DANCER * scale;
  // no arrow dances behind what Wick says, nor behind "That is enough". It still goes up, also where that leaves little room
  const highest = Math.min(top + HEAD + dancer / 2, middle.y - dancer * 0.4);
  return {
    button,
    thick,
    buttons: [
      { x: pad, y: y - above },
      { x: pad + (leftHanded ? -beside : beside), y },
      { x: pad, y: y + above },
      { x: pad - (leftHanded ? -beside : beside), y },
    ].map(mirror),
    slot,
    slots: Array.from({ length: steps }, (_, i) => ({ x: middle.x + (i - (steps - 1) / 2) * wide, y: row })),
    again: mirror(again),
    other,
    stages: [
      { x: middle.x, y: Math.max(highest, middle.y - far.y) },
      { x: middle.x + far.x, y: middle.y },
      { x: middle.x, y: middle.y + far.y },
      { x: middle.x - far.x, y: middle.y },
    ],
    dancer,
  };
}
