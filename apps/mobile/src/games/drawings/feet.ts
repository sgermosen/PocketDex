/** Two plush paws, seen from above. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { fill, joined, oval, shine, tone } from '../../ui/icons/draw.ts';

export function paw(colour: string, light: string): Drawing {
  const felt = tone(colour);
  return [
    ...joined(
      [
        oval(24, 29.6, 14.6, 14.4),
        oval(10.6, 14.6, 5.2, 6.4, -22),
        oval(24, 9.6, 5.6, 6.8),
        oval(37.4, 14.6, 5.2, 6.4, 22),
      ],
      felt,
      { depth: 2.2 },
    ),
    ...fill(oval(24, 32.4, 8.4, 7.4), light, 0.95),
    ...fill(oval(11, 14.6, 2.5, 3.4, -22), light, 0.95),
    ...fill(oval(24, 10, 2.8, 3.6), light, 0.95),
    ...fill(oval(37, 14.6, 2.5, 3.4, 22), light, 0.95),
    ...shine(15.4, 22.6, 2.6, 1.3, -40, 0.7),
  ];
}
