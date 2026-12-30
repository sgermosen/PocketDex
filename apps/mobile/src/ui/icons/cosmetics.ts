/**
 * Everything to wear and to hold as a drawing. Hats, outfits, backpacks and lanterns get a rendered picture as soon as the app has
 * one (tools/cosmetic-pictures.ts) and show the icon of their drawer until then. Ribbons, footprints and glass are effects without
 * a model: they are always drawn, from the same colours as the effect itself.
 */
import type { CosmeticDef } from '@game/core';
import { mix, shadow } from '../theme/colour-math.ts';
import { bow, slotIcons } from './clothes.ts';
import type { Drawing, Point, Tone } from './draw.ts';
import {
  arc,
  box,
  cord,
  fill,
  heart,
  inside,
  joined,
  leaf,
  line,
  oval,
  place,
  poly,
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
} from './draw.ts';

type Look = Pick<CosmeticDef, 'slot' | 'style'>;
/** One small thing on the whole grid of 48 x 48. */
type Sign = (c: Tone) => Drawing;

const RIM = 3.4;
const DEPTH = 3.4;
const NOTE: Sign = (c) => [
  ...joined(
    [box(27, 6, 6.6, 31, 2), 'M27 6C35 7 43 12 42 24C39 18 34 17 27 17.6Z', oval(22.6, 37, 11.4, 8.4, -18)],
    c,
    {
      rim: RIM * 0.8,
      depth: DEPTH,
    },
  ),
];
const SIGNS = {
  leaf: (c) => [
    ...solid(leaf(8, 41, 41, 6, 25), c, { rim: RIM, depth: DEPTH }),
    ...stroke('M9.6 39.4L35 12.4M19 29.4L18 20M19 29.4L29.4 30.6M27 21L26.6 13.6M27 21L34.6 21.6', c.rim, 2.4, 0.7),
  ],
  bubble: (c) => [
    ...fill(oval(24, 24, 19), c.base, 0.55),
    ...stroke(oval(24, 24, 19), c.rim, RIM),
    ...stroke(arc(24, 24, 13, 20, 78), '#ffffff', 3.4, 0.8),
    ...shine(16.4, 15.4, 5.4, 3.2),
  ],
  note: NOTE,
  star: (c) => solid(star(24, 25.4, 21.6, 11.4, 5, 4), c, { rim: RIM, depth: DEPTH }),
  dot: (c) => solid(oval(24, 24, 18), c, { rim: RIM, depth: DEPTH }),
  step: (c) => [
    ...solid('M24 3C33 3 37 10 36 18C35.4 23 33 26 32.6 29.6H15.6C15 25 11.6 22 11.6 15C11.6 8 16 3 24 3Z', c, {
      rim: RIM,
      depth: DEPTH,
    }),
    ...solid(box(15.4, 33, 17.4, 12.4, [3, 8]), c, { rim: RIM, depth: DEPTH }),
  ],
  ember: (c) => [
    ...fill(oval(24, 26, 22), c.base, 0.3),
    ...solid('M24 3C25 13 38 17.4 38 30A14 14 0 0 1 10 30C10 22 17 20 24 3Z', c, { rim: RIM, depth: DEPTH }),
    ...solid('M24 21C25 27 31 28.4 31 34.4A7 7 0 0 1 17 34.4C17 29.4 21.4 28 24 21Z', T.lemon, { rim: 0, depth: 2 }),
  ],
  heart: (c) => solid(heart(24, 25, 40, 37), c, { rim: RIM, depth: DEPTH }),
  spark: (c) => solid(star(24, 24, 23, 8.4, 4, 3), c, { rim: RIM * 0.8, depth: DEPTH }),
} satisfies Record<string, Sign>;

const GLEAM = '#ffd84a';
/** Beside the bow, for ribbons that leave something behind. */
const BESIDE: Record<string, [Sign, Tone] | undefined> = {
  notes: [SIGNS.note, T.violet],
  gold: [SIGNS.spark, T.lemon],
  embers: [SIGNS.ember, T.orange],
  hearts: [SIGNS.heart, T.red],
};
function ribbon(fx: string | undefined, colours: readonly string[]): Drawing {
  const [light, plain] = [colours[0] ?? '#eef4ff', colours[1] ?? '#9fb7d9'];
  // dark gold is brown on paper; in the hand it gleams as well (fx/ribbon-look.ts)
  const main = fx === 'gold' ? mix(plain, GLEAM, 0.6) : plain;
  if (colours.length > 2) return bow(tone(shadow(colours.at(-1)!, 0.1)), tone('#fff3d9'), colours);
  const beside = BESIDE[fx ?? ''];
  return [
    ...place(bow(tone(main), tone(light)), beside ? 21.6 : 24, beside ? 22 : 24, beside ? 43 : 48),
    ...(beside ? place(beside[0](beside[1]), 38, 36.6, 20, 10) : []),
  ];
}

const UNDER: Record<string, Sign | undefined> = {
  leaves: SIGNS.leaf,
  bubbles: SIGNS.bubble,
  notes: SIGNS.note,
  stars: SIGNS.star,
  rainbow: SIGNS.dot,
  paint: SIGNS.step,
  embers: SIGNS.ember,
};
/** On the way up. Many colours need more places than two. */
const THREE: readonly [x: number, y: number, size: number, turn: number][] = [
  [11.4, 36.4, 21, -12],
  [28.4, 26.4, 20, 14],
  [35.6, 9.4, 17, 2],
];
const FIVE: readonly [x: number, y: number, size: number, turn: number][] = [
  [8.4, 39.4, 16, 0],
  [22, 38, 15, 0],
  [34.6, 32, 14, 0],
  [40.6, 20, 13, 0],
  [37, 7.6, 12, 0],
];
function trail(fx: string | undefined, colours: readonly string[]): Drawing {
  const sign = UNDER[fx ?? ''] ?? SIGNS.step;
  return (colours.length > 4 ? FIVE : THREE).flatMap(([x, y, size, turn], i) =>
    place(sign(tone(colours[i % colours.length] ?? '#b97843')), x, y, size, turn),
  );
}

// the same ball on the same foot as the icon of the globe
const BALL = 'M8.4 33.4C5.2 30 3.8 26 3.8 21.8C3.8 11.4 12.8 3.4 24 3.4S44.2 11.4 44.2 21.8C44.2 26 42.8 30 39.6 33.4Z';
/** Glasses darker than this have night behind them. */
const NIGHT = '#6a70a8';
const FLOATS: Record<string, ((first: string, second: string) => Drawing) | undefined> = {
  leaves: (_, second) => [
    ...place(SIGNS.leaf(tone(second)), 13, 14.6, 11, -20),
    ...place(SIGNS.leaf(tone(mix(second, '#ffd34d', 0.6))), 25, 9.6, 9, 60),
    ...place(SIGNS.leaf(tone(mix(second, '#d8412f', 0.45))), 35.4, 16, 11, 12),
  ],
  frost: () => [
    // frost creeps up from the foot, and one flower of ice has already opened
    ...fill(
      'M2 36V23C6 24 7 27.4 10.4 27C14 26.6 15 30.4 20 29.6C26 28.6 29 31.4 34 28C38 25.4 40 21 46 21V36Z',
      '#ffffff',
      0.86,
    ),
    ...[0, 60, 120].flatMap((turn) =>
      place(
        [
          ...stroke(line([24, 4], [24, 44]), '#ffffff', 5.4),
          ...stroke('M15 6L24 14L33 6M15 42L24 34L33 42', '#ffffff', 4.4),
        ],
        17,
        15,
        20,
        turn,
      ),
    ),
    // and somebody has drawn a face
    ...place(
      [...stroke(oval(24, 24, 20), '#ffffff', 4.6), ...stroke('M17 15V21M31 15V21M14 28Q24 39 34 28', '#ffffff', 4.6)],
      34,
      12.6,
      13,
    ),
  ],
  aurora: (first, second) => [
    ...stroke('M2 19C9 9 15 21 23 13S38 5 47 13', second, 8, 0.75),
    ...stroke('M2 14.6C9 4.6 15 16.6 23 8.6S38 0.6 47 8.6', first, 6.4, 1),
  ],
  stars: (_, second) =>
    (
      [
        [12, 17, 7],
        [21, 8.6, 5],
        [30.4, 14, 8],
        [38.4, 20, 5],
      ] as const
    ).flatMap(([x, y, size]) => fill(star(x, y, size / 2, size / 5, 4, 0.4), second)),
};
function globe(fx: string | undefined, colours: readonly string[]): Drawing {
  const [first, second] = [colours[0] ?? '#dff1ff', colours[1] ?? '#ffffff'];
  const clear = fx === 'clear';
  const dark = fx === 'stars';
  const night = dark || fx === 'aurora';
  const air = fx === 'aurora' ? mix(second, NIGHT, 0.75) : fx === 'frost' ? mix(first, second, 0.55) : first;
  // whatever stands behind coloured glass takes on some of its colour
  const behind = (hex: string): string => mix(hex, night ? NIGHT : clear ? hex : second, night ? 0.45 : 0.28);
  const thing = (hex: string): Tone => tone(behind(hex));
  const roof: Point[] = [
    [15, 22.6],
    [24, 14.6],
    [33, 22.6],
  ];
  const rim = clear
    ? '#3476a8'
    : dark
      ? shadow(first, 0.35)
      : fx === 'aurora'
        ? mix(second, '#262b78', 0.65)
        : shadow(second, 0.2);
  const floats = FLOATS[fx ?? '']?.(first, second) ?? [];
  return [
    ...fill(BALL, air),
    ...inside(BALL, [
      ...(fx === 'frost' ? [] : floats.filter((mark) => !mark.place)),
      ...fill('M-2 29Q9 21 22 25.6T50 24V42H-2Z', behind('#7cc35c')),
      ...solid(box(18, 21.4, 12, 9, 1), thing('#fff3d9'), { rim: 1.5, depth: 1.2 }),
      ...solid(poly(roof, 1.6), thing('#f4745c'), { rim: 1.5, depth: 1 }),
      ...fill(box(22, 25, 4, 6, 1.4), night ? '#ffd97a' : behind('#8a5236')),
      ...cord(line([36, 29], [36, 25]), thing('#b97843'), 1.5),
      ...solid(oval(36, 22.6, 3.8, 4.4), thing('#62b54d'), { rim: 1.4, depth: 1.2 }),
      ...fill('M-2 32Q12 26.6 25 30T50 29V44H-2Z', behind('#58a548')),
      ...(fx === 'frost' ? floats.filter((mark) => !mark.place) : []),
    ]),
    // a placed mark would take the edge of the ball with it
    ...floats.filter((mark) => mark.place),
    ...stroke(BALL, rim, 2.5),
    ...stroke(arc(24, 21.8, 16.8, 186, 232), '#ffffff', 2.8, night ? 0.65 : 0.9),
    ...solid('M10 32H38L41.6 41.2Q42.4 44.6 39 44.6H9Q5.6 44.6 6.4 41.2Z', T.wood, { depth: 2.8 }),
    ...solid(box(17.4, 35.6, 13.2, 5.4, 2), clear ? T.brass : tone(dark ? second : fx === 'aurora' ? first : second), {
      rim: 1.4,
      depth: 1,
    }),
  ];
}

const DRAWN: Partial<Record<CosmeticDef['slot'], (fx: string | undefined, colours: readonly string[]) => Drawing>> = {
  ribbon,
  trail,
  globe,
};

/** Whatever this version of the app does not know (new content from the server) looks like its drawer. */
export function cosmeticDrawing({ slot, style: { colors, fx } }: Look): Drawing {
  const draw = colors?.length ? DRAWN[slot] : undefined;
  return draw?.(fx, colors!) ?? slotIcons[`slot-${slot}`] ?? slotIcons['slot-outfit'];
}
/** Looks that are drawn on purpose, with the names of their effects. The others wait for a picture. */
export const KNOWN_EFFECTS: Readonly<Record<'ribbon' | 'trail' | 'globe', readonly string[]>> = {
  ribbon: ['plain', 'rainbow', ...Object.keys(BESIDE)],
  trail: Object.keys(UNDER),
  globe: ['clear', 'tint', ...Object.keys(FLOATS)],
};
