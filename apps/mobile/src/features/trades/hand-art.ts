/** An open hand that holds somebody out, palm up. Drawn on the grid of the icons, without React. */
import type { AvatarLook } from '@game/core';
import { SKIN_TONES } from '@game/core';
import type { Drawing, Point } from '../../ui/icons/draw.ts';
import { box, fill, inside, joined, oval, solid, stroke, tone } from '../../ui/icons/draw.ts';

/** A finger: round at both ends. */
function finger([x, y]: Point, [x2, y2]: Point, thick: number): string {
  const long = Math.hypot(x2 - x, y2 - y);
  const [dx, dy] = [((y - y2) / long) * thick, ((x2 - x) / long) * thick];
  const at = (px: number, py: number): string => `${px.toFixed(2)} ${py.toFixed(2)}`;
  return `M${at(x - dx, y - dy)}L${at(x2 - dx, y2 - dy)}A${thick} ${thick} 0 0 1 ${at(x2 + dx, y2 + dy)}L${at(x + dx, y + dy)}A${thick} ${thick} 0 0 1 ${at(x - dx, y - dy)}Z`;
}

/** Where somebody stands on the palm, as a share of the drawing. */
export const STANDS = { x: 24 / 48, y: 35 / 48 };
const PALM = oval(21, 37, 14, 7);
const HAND = [
  finger([17, 34], [21.6, 26.8], 2.9),
  finger([28, 33.6], [40, 28.6], 2.7),
  finger([29, 36], [43, 33], 2.8),
  finger([28, 39], [42.2, 38], 2.7),
  finger([25, 41], [37.4, 42.2], 2.5),
  PALM,
  box(6, 32.2, 12, 10.6, 3),
];
/** Where a finger ends and the next one begins. */
const BETWEEN = 'M31 34.4L35.4 32.8M31.4 37.4L36.6 36.4M29.8 40.2L34.6 40.4';
const CUFF = box(5.4, 29.8, 5.4, 15, 2);
const SLEEVE = box(-6, 31, 14.4, 12.6, 3);

const made = new Map<string, Drawing>();
/** In the skin and the sleeve of whoever holds it out. */
export function openHand({ skin, color }: Pick<AvatarLook, 'skin' | 'color'>): Drawing {
  const key = `${skin} ${color}`;
  const known = made.get(key);
  if (known) return known;
  const hand = tone(SKIN_TONES[skin]);
  const cloth = tone(color);
  const drawing: Drawing = [
    ...solid(SLEEVE, cloth, { depth: 2.4 }),
    ...joined(HAND, hand, { depth: 2.2 }),
    ...inside(PALM, fill(oval(23, 36.4, 10, 3.4), hand.rim, 0.2)),
    ...stroke(BETWEEN, hand.rim, 1.5, 0.6),
    ...solid(CUFF, cloth, { rim: 1.9, depth: 1.6 }),
  ];
  made.set(key, drawing);
  return drawing;
}
