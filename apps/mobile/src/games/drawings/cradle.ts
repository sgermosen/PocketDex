/** A crescent moon as a cradle, with a small star that sleeps in it. It hangs on two cords from its tips. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { box, fill, inside, oval, shine, solid, star, stroke, T, tone } from '../../ui/icons/draw.ts';
import { asleep } from './faces.ts';

const MOON = 'M3.5 12A22 22 0 1 0 44.5 12A20.6 20.6 0 0 1 3.5 12Z';
const BLANKET = 'M8.6 24.4Q16.6 21.6 24 24.8Q31.4 21.6 39.4 24.4L37 33H11Z';
const CAP = 'M18.2 10.4Q19.8 3.6 26.8 3Q34 2.8 36.4 8.8Q32.4 6.8 29.8 10.6Z';

/** Where the cords are tied, on the grid of 48. */
export const TIPS = { left: 3.9, right: 44.1, y: 12.4 } as const;
/** Lower edge of the moon on this grid. */
export const KEEL = 43.4;

const moonlight = tone('#ffe9a6', { shade: '#f3c562', light: '#fffbe6', rim: '#a8690f' });
const wool = tone('#a99be8', { shade: '#8a7ad6', light: '#cfc6f8', rim: '#4b3f97' });

export const CRADLE: Drawing = [
  ...solid(star(24, 18.6, 14, 8.2, 5, 3), T.lemon, { depth: 2 }),
  ...asleep(24, 17, 3.7),
  ...fill(oval(18, 19.6, 1.5, 1) + oval(30, 19.6, 1.5, 1), '#ff8f7a', 0.7),
  ...solid(CAP, T.sky, { rim: 1.7, depth: 1.4 }),
  ...solid(box(16.8, 9, 14.4, 3.4, 1.7), T.cream, { rim: 1.5, depth: 0.8 }),
  ...solid(oval(36.8, 10, 2), T.cream, { rim: 1.5, depth: 0.8 }),
  ...solid(BLANKET, wool, { rim: 1.9, depth: 1.4 }),
  ...inside(
    BLANKET,
    fill([13.6, 20.6, 27.6, 34.4].map((x, i) => oval(x, i % 2 ? 29 : 27, 1.3)).join(''), '#ffffff', 0.8),
  ),
  ...solid(MOON, moonlight, { depth: 3 }),
  ...inside(MOON, [
    // the seas of the moon
    ...fill(
      oval(11, 29, 2.4, 1.8, 40) + oval(38.6, 26.4, 1.8, 1.4, -40) + oval(35, 34.4, 2.2, 1.5, -35),
      '#f3cf7c',
      0.75,
    ),
  ]),
  ...stroke(MOON, moonlight.rim, 2.1),
  ...asleep(24, 35.4, 4.4),
  ...fill(oval(16.4, 37.4, 1.9, 1.2) + oval(31.6, 37.4, 1.9, 1.2), '#ff9f7a', 0.7),
  ...shine(7.4, 20.4, 2.4, 0.9, 72, 0.8),
  ...solid(oval(TIPS.left, TIPS.y, 1.9) + oval(TIPS.right, TIPS.y, 1.9), T.berry, { rim: 1.5, depth: 0.7 }),
];

/** The two cushions that the cradle is rocked to. */
export const CUSHIONS: readonly [moon: Drawing, star: Drawing] = [
  [
    ...solid('M29 7.4A17.6 17.6 0 1 0 41.4 31.4A14 14 0 0 1 29 7.4Z', moonlight, { depth: 2.8 }),
    ...asleep(16.6, 26, 4.2),
    ...fill(oval(10.4, 29.4, 1.8, 1.2), '#ff9f7a', 0.7),
    ...fill(oval(22.6, 29.4, 1.8, 1.2), '#ff9f7a', 0.7),
  ],
  [
    ...solid(star(24, 25.4, 20.4, 11.6, 5, 4), T.lemon, { depth: 2.8 }),
    ...asleep(24, 24.4, 4.8),
    ...fill(oval(16.8, 28, 1.9, 1.2), '#ff8f7a', 0.7),
    ...fill(oval(31.2, 28, 1.9, 1.2), '#ff8f7a', 0.7),
  ],
];
