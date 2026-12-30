/** Where the cradle, its stars and its cushions are. No React: a test looks at every room. */
import { KEEL, TIPS } from './drawings/cradle.ts';
import type { Line } from './hanging.ts';
import { onLine } from './hanging.ts';
import type { Room, Spot } from './room.ts';

export interface Nursery {
  line: Line;
  /** One small star for every swing, along the line. */
  star: number;
  stars: readonly Spot[];
  /** The cradle hangs here. */
  pivot: Spot;
  /** Size of the drawing of the cradle. */
  cradle: number;
  /** From the pivot down to the tips of the moon. */
  cord: number;
  cushion: number;
  /** Middles of the faces: moon on the left, star on the right. */
  cushions: readonly [moon: Spot, star: Spot];
}

/** Degrees to each side. */
export const WIDEST = 30;
const EDGE = 8;
const REACH = 560;
const CUSHION = 72;
/** A cushion is a toy with a moulded edge. */
export const THICK = 7;
/** The nightcap of the star reaches so far above the tips of the moon. */
const CAP = TIPS.y - 2;
const GRID = 48;

export function nursery(steps: number, { width, middle, hands, scale }: Room): Nursery {
  const line = { y: hands.top - 4, sag: 10 * scale };
  const pivot = onLine(line, middle.x, width);
  const star = Math.round(27 * Math.max(0.9, scale));
  const room = hands.bottom - pivot.y - EDGE;
  const deep = (KEEL - TIPS.y) / GRID;
  const cradle = Math.floor(Math.min(158 * scale, (room - star) / (deep + CAP / GRID)));

  const wide = Math.min(width, REACH * Math.max(1, scale)) - EDGE * 2;
  const cushion = Math.round(CUSHION * Math.max(1, scale));
  const low = hands.bottom - THICK - cushion / 2;
  // on a tablet the cushions stay where the cradle can reach them
  const beside = Math.min(width / 2 - EDGE - cushion / 2, cradle * 1.25);
  return {
    line,
    star,
    stars: Array.from({ length: steps }, (_, i) =>
      onLine(line, middle.x - wide / 2 + (wide / steps) * (i + 0.5), width),
    ),
    pivot,
    cradle,
    cord: room - cradle * deep,
    cushion,
    cushions: [
      { x: middle.x - beside, y: low },
      { x: middle.x + beside, y: low },
    ],
  };
}
