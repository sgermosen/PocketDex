/** What the camera looks for: another phone with a square picture on it. Cut out of paper with a white edge, so that it is seen in front of everything. On the grid of the icons. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { box, fill, line, oval, solid, stroke, T } from '../../ui/icons/draw.ts';

/** The three big squares that everybody knows from a QR picture, and a few of the small ones. */
const CORNERS = [
  [18.2, 17],
  [25.6, 17],
  [18.2, 24.4],
] as const;
const DOTS = [
  [24, 23],
  [25.8, 24.8],
  [27.6, 23],
  [29.4, 24.8],
  [24, 26.6],
  [27.6, 26.6],
  [25.8, 28.4],
  [29.4, 28.4],
  [23.2, 18.2],
  [18.4, 22.8],
] as const;

export const PHONE_WITH_CODE: Drawing = [
  ...fill(box(8.6, 0, 30.8, 47.8, 7.2), T.white.base),
  ...solid(box(11, 2.4, 26, 43, 5), T.ink, { depth: 2.2 }),
  ...fill(box(13.8, 6.4, 20.4, 33, 2.4), T.cream.base),
  // the ribbon with the name of the page
  ...fill(box(17, 8.6, 14, 4, 1.4), T.red.base),
  ...stroke(line([19.6, 10.6], [28.4, 10.6]), T.cream.light, 1),
  ...fill(box(15.8, 14.6, 16.4, 16.6, 2), '#ffffff'),
  ...stroke(box(15.8, 14.6, 16.4, 16.6, 2), T.sand.shade, 0.7),
  ...CORNERS.flatMap(([x, y]) => [
    ...stroke(box(x + 0.5, y + 0.5, 3.4, 3.4, 0.5), T.ink.rim, 1),
    ...fill(box(x + 1.5, y + 1.5, 1.4, 1.4), T.ink.rim),
  ]),
  ...DOTS.flatMap(([x, y]) => fill(box(x, y, 1.5, 1.5, 0.2), T.ink.rim)),
  ...fill(box(16.6, 33.4, 14.8, 3.6, 1.6), T.red.base),
  ...fill(oval(24, 42.4, 1.3), '#8a80a8'),
];
