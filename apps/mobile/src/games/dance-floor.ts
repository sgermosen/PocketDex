/** Where everything of copycat lies. No React: a test looks at every row on every phone. */
import type { Room, Spot } from './room.ts';

export interface DanceFloor {
  /** Width of one arrow button, and the height of its moulded edge. */
  button: number;
  thick: number;
  /** Middles of the faces of the arrow buttons: up, right, down, left. */
  buttons: readonly Spot[];
  /** What was danced already lies here, one patch for every step. */
  slot: number;
  slots: readonly Spot[];
  /** Middle of the button that shows everything again. */
  again: Spot;
  /** Where the arrows dance around the creature: up, right, down, left. */
  stages: readonly Spot[];
}

const GAP = 8;
const EDGE = 8;
/** The felt around the four buttons. */
export const MAT = 7;
const LEAST = 56;
const REACH = 520;

export function danceFloor(
  steps: number,
  { width, height, hands, middle, scale }: Room,
  leftHanded: boolean,
): DanceFloor {
  const button = Math.round(Math.max(LEAST, 62 * scale));
  const thick = button >= 72 ? 7 : 5;
  // left and right lie between the other two, so that all four are close to one thumb
  const beside = button + GAP;
  const above = (button + thick + GAP) / 2;
  const pad: Spot = { x: middle.x, y: hands.bottom - thick - button / 2 - above };

  const room = Math.min(width, REACH) - EDGE * 2;
  const slot = Math.round(Math.min(36 * Math.max(0.9, scale), room / steps - 4));
  // in the middle of what is free above the buttons; on a very small phone it moves up a little
  const free = pad.y - above - button / 2 - MAT - 3 - hands.top;
  const row = hands.top + Math.min(free / 2, free - slot / 2);
  const wide = slot + 4;

  const far = { x: Math.min(width * 0.35, 190), y: Math.min(height * 0.165, 190) };
  return {
    button,
    thick,
    buttons: [
      { x: pad.x, y: pad.y - above },
      { x: pad.x + beside, y: pad.y },
      { x: pad.x, y: pad.y + above },
      { x: pad.x - beside, y: pad.y },
    ],
    slot,
    slots: Array.from({ length: steps }, (_, i) => ({ x: middle.x + (i - (steps - 1) / 2) * wide, y: row })),
    // away from the thumb that plays
    again: {
      x: leftHanded ? width - EDGE - LEAST / 2 : EDGE + LEAST / 2,
      y: hands.bottom - LEAST / 2 - 5,
    },
    stages: [
      { x: middle.x, y: middle.y - far.y },
      { x: middle.x + far.x, y: middle.y },
      { x: middle.x, y: middle.y + far.y },
      { x: middle.x - far.x, y: middle.y },
    ],
  };
}
