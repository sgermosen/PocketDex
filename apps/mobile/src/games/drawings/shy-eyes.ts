/** Two shy eyes that look out of the Mist, and the same eyes squeezed shut. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { fill, oval, stroke } from '../../ui/icons/draw.ts';

const INK = '#3a3563';
const blush = fill(oval(7.4, 33.4, 3.6, 2.2) + oval(40.6, 33.4, 3.6, 2.2), '#ff9db5', 0.75);

export const SHY_EYES: Drawing = [
  ...blush,
  ...fill(oval(14.4, 24, 7, 8.4) + oval(33.6, 24, 7, 8.4), '#ffffff'),
  ...stroke(oval(14.4, 24, 7, 8.4) + oval(33.6, 24, 7, 8.4), INK, 1.8),
  // it looks down to the hand
  ...fill(oval(15, 26.8, 4, 5) + oval(33, 26.8, 4, 5), INK),
  ...fill(oval(13.4, 24.4, 1.5, 1.8) + oval(31.4, 24.4, 1.5, 1.8), '#ffffff'),
  // brows that are not quite sure
  ...stroke('M7.6 13.4Q11.6 10.2 16.4 10.6M40.4 13.4Q36.4 10.2 31.6 10.6', INK, 2),
];
export const SHUT_EYES: Drawing = [...blush, ...stroke('M9 20.6L17.6 25L9 29.4M39 20.6L30.4 25L39 29.4', INK, 2.6)];
