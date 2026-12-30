/** The printed edge of a poster: two small ornaments take turns around the whole sheet. Every festival has its own two. */
import type { EventId } from '@game/core';
import type { Drawing, Mark } from '../../../ui/icons/draw.ts';
import { box, drop, heart, leaf, oval, poly, scallop, star } from '../../../ui/icons/draw.ts';
import { dot } from './press.ts';
import type { Inks } from './print.ts';

/** Drawn around its middle, about 13 points large. */
type Ornament = (x: number, y: number, inks: Inks) => Drawing;

const spark: Ornament = (x, y, { second }) => [{ d: star(x, y, 6, 2, 4, 0.8), fill: second }];
const spot: Ornament = (x, y, { key }) => [{ d: dot(x, y, 2), fill: key }];
const flower =
  (petals: number, size: number): Ornament =>
  (x, y, { second, key }) => [
    {
      d: Array.from({ length: petals }, (_, i) => {
        const a = (i * Math.PI * 2) / petals - Math.PI / 2;
        return dot(x + Math.cos(a) * size, y + Math.sin(a) * size, size * 0.72);
      }).join(''),
      fill: second,
    },
    { d: dot(x, y, size * 0.52), fill: key },
  ];

const ORNAMENTS: Readonly<Record<EventId, readonly [Ornament, Ornament]>> = {
  // bulbs on a string
  'home-lights': [
    (x, y, { third, second, key }) => [
      { d: oval(x, y + 1.4, 3.6, 5), fill: third },
      { d: box(x - 2, y - 6.4, 4, 3.6, 0.8), fill: key },
      { d: oval(x - 1.2, y + 0.4, 0.8, 1.7), fill: second },
    ],
    spark,
  ],
  'lantern-friends': [
    (x, y, { third }) => [{ d: heart(x, y, 11), fill: third }],
    (x, y, { second, key }) => [
      { d: oval(x, y, 5, 4.6), fill: second },
      { d: box(x - 2.4, y - 6.2, 4.8, 1.8, 0.6) + box(x - 2.4, y + 4.4, 4.8, 1.8, 0.6), fill: key },
    ],
  ],
  // two pots of paint
  'color-day': [
    (x, y, { second }) => [{ d: scallop(x, y, 5.8, 6, 1.9) + dot(x + 6.4, y - 4.6, 1.2), fill: second }],
    (x, y, { third }) => [{ d: scallop(x, y, 4.4, 5, 1.5, 20) + dot(x - 5.2, y + 4.4, 1), fill: third }],
  ],
  'seed-and-spark': [
    (x, y, { second, key }) => [
      { d: leaf(x, y + 5, x - 6, y - 4, 2.6) + leaf(x, y + 5, x + 6, y - 4, 2.6), fill: second },
      { d: box(x - 0.7, y - 1, 1.4, 7.4, 0.6), fill: key },
    ],
    (x, y, { third }) => [{ d: star(x, y, 5.4, 1.8, 4, 0.8), fill: third }],
  ],
  // the corners that hold a photo, and the flower of the wallpaper
  'together-days': [
    flower(5, 3.6),
    (x, y, { third }) => [
      {
        d: poly(
          [
            [x, y - 5],
            [x + 5, y],
            [x, y + 5],
            [x - 5, y],
          ],
          1,
        ),
        fill: third,
      },
    ],
  ],
  'long-light': [
    (x, y, { second, third }) => [
      { d: star(x, y, 7, 4, 10, 0.4), fill: third },
      { d: dot(x, y, 3.2), fill: second },
    ],
    spot,
  ],
  'moon-journey': [
    (x, y, { second }) => [
      {
        d: `M${x + 1.8} ${y - 5.8}A6 6 0 1 0 ${x + 1.8} ${y + 5.8}A7 7 0 0 1 ${x + 1.8} ${y - 5.8}Z`,
        fill: second,
      },
    ],
    (x, y, { third }) => [{ d: star(x, y, 5, 2.2, 5, 0.6), fill: third }],
  ],
  // what melts
  'ice-pop-parade': [
    (x, y, { second, key }) => [
      { d: `M${x - 3.4} ${y + 3}V${y - 2.6}A3.4 3.4 0 0 1 ${x + 3.4} ${y - 2.6}V${y + 3}Z`, fill: second },
      { d: box(x - 0.9, y + 3, 1.8, 4, 0.6), fill: key },
    ],
    (x, y, { third }) => [{ d: drop(x, y - 5, 2.9, y + 4.6), fill: third }],
  ],
  // an apple for the break, and a star for everybody
  'first-day-brave': [
    (x, y, { third, key }) => [
      {
        d: `M${x} ${y - 2.6}C${x - 3.4} ${y - 5} ${x - 6} ${y - 2} ${x - 5.4} ${y + 1.4}C${x - 5} ${y + 5} ${x - 2} ${y + 6.4} ${x} ${y + 5}C${x + 2} ${y + 6.4} ${x + 5} ${y + 5} ${x + 5.4} ${y + 1.4}C${x + 6} ${y - 2} ${x + 3.4} ${y - 5} ${x} ${y - 2.6}Z`,
        fill: third,
      },
      { d: leaf(x, y - 2.8, x + 3.6, y - 7, 1.3), fill: key },
    ],
    (x, y, { second }) => [{ d: star(x, y, 5.4, 2.5, 5, 0.8), fill: second }],
  ],
  'harvest-thanks': [
    (x, y, { second, key }) => [
      {
        d: [-3.6, 0, 3.6]
          .map((k) => leaf(x, y + k + 2, x - 4.6, y + k - 2.4, 1.6) + leaf(x, y + k + 2, x + 4.6, y + k - 2.4, 1.6))
          .join(''),
        fill: second,
      },
      { d: box(x - 0.6, y - 4.6, 1.2, 12, 0.5), fill: key },
    ],
    (x, y, { third }) => [{ d: dot(x, y, 2.6), fill: third }],
  ],
  'kind-masks': [flower(8, 4), (x, y, { third }) => [{ d: leaf(x - 5, y + 3, x + 5, y - 3, 2.8), fill: third }]],
  'kindness-week': [
    (x, y, { second }) => [{ d: heart(x, y, 10.4), fill: second }],
    (x, y, { key }) => [{ d: drop(x, y - 5.4, 2.8, y + 4.4), fill: key }],
  ],
};
const PLAIN: readonly [Ornament, Ornament] = [spark, spot];

/** From the middle of one ornament to the middle of the next. */
const STEP = 19;

/**
 * A strip of ornaments. It begins and ends with half a step of air, whatever its length is, and has as few marks as one
 * pair: a poster is long, and hundreds of small paths would be slow.
 */
export function stripOf(
  id: EventId,
  inks: Inks,
  { length, wide, down }: { length: number; wide: number; down: boolean },
): Drawing {
  const pair = ORNAMENTS[id] ?? PLAIN;
  // an odd number: both ends look the same
  const many = Math.max(1, Math.round((length / STEP - 1) / 2) * 2 + 1);
  const places = Array.from({ length: many }, (_, i) => ((i + 0.5) * length) / many);
  return pair.flatMap((ornament, which) => {
    const pieces = places
      .filter((_, i) => i % 2 === which)
      .map((at) => (down ? ornament(wide / 2, at, inks) : ornament(at, wide / 2, inks)));
    return (pieces[0] ?? []).map((mark, k): Mark => ({ ...mark, d: pieces.map((piece) => piece[k]!.d).join('') }));
  });
}
