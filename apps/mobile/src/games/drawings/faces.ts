import type { Drawing } from '../../ui/icons/draw.ts';
import { stroke } from '../../ui/icons/draw.ts';

/** Two closed eyes and a small calm mouth. w = from the middle of the face to an eye. */
export const asleep = (cx: number, cy: number, w: number, ink = '#2b2540'): Drawing => [
  ...stroke(
    [-1, 1].map((side) => `M${cx + side * w - w * 0.42} ${cy}q${w * 0.42} ${w * 0.5} ${w * 0.84} 0`).join(''),
    ink,
    w * 0.3,
  ),
  ...stroke(`M${cx - w * 0.26} ${cy + w * 0.72}q${w * 0.26} ${w * 0.14} ${w * 0.52} 0`, ink, w * 0.26),
];
