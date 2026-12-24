/** Ribbon shapes, sewing buttons for rarity, and stage marks. */
import type { Rarity, SealId } from '@game/core';
import { SEAL_PATHS, SEALS } from '@game/core';
import type { Drawing, Tone } from './draw.ts';
import { box, fill, heart, line, oval, scallop, shine, solid, star, stroke, T, tone } from './draw.ts';

// ---------------------------------------------------------------- ribbons

/** The real line from the rules in a box of the given size, as path data. */
function sealPath(seal: SealId, size: number, inset = 0): string {
  const k = size - inset * 2;
  const step = Math.max(1, Math.floor(SEAL_PATHS[seal].length / 60));
  const points = SEAL_PATHS[seal].filter((_, i, all) => i % step === 0 || i === all.length - 1);
  return points
    .map((q, i) => `${i ? 'L' : 'M'}${(inset + q.x * k).toFixed(2)} ${(inset + q.y * k).toFixed(2)}`)
    .join('');
}

const ribbon = (seal: SealId): Drawing => {
  const d = sealPath(seal, 48, 3.4);
  const first = SEAL_PATHS[seal][0]!;
  const x = 3.4 + first.x * 41.2;
  const y = 3.4 + first.y * 41.2;
  return [
    { d, stroke: T.honey.rim, width: 9 },
    { d, stroke: T.honey.base, width: 5.2 },
    { d, stroke: '#fff6cf', width: 1.7, move: [-0.5, -0.7], opacity: 0.95 },
    ...solid(oval(x, y, 3.9), T.white, { rim: 1.7, depth: 1 }),
  ];
};
export const ribbonIcons = Object.fromEntries(SEALS.map((seal) => [`ribbon-${seal}`, ribbon(seal)])) as Record<
  `ribbon-${SealId}`,
  Drawing
>;

// ---------------------------------------------------------------- rarity: sewing buttons

const holes = (points: readonly (readonly [number, number])[], r: number, colour: string): Drawing =>
  points.flatMap(([x, y]) => fill(oval(x, y, r), colour));
const button = (outline: string, inner: string, c: Tone): Drawing => [
  ...solid(outline, c, { depth: 3.4 }),
  ...solid(inner, tone(c.shade, { light: c.rim, shade: c.base, rim: c.rim }), { rim: 1.3, depth: 1.8 }),
];
const FOUR = [
  [19, 19],
  [29, 19],
  [19, 29],
  [29, 29],
] as const;
const crossStitch = (colour: string): Drawing =>
  stroke(line([19, 19], [29, 29]) + line([29, 19], [19, 29]), colour, 2.3);

const rarities = {
  common: [
    ...button(oval(24, 24, 18), oval(24, 24, 11.6), T.tan),
    ...holes(
      [
        [19.4, 24],
        [28.6, 24],
      ],
      2.6,
      T.tan.rim,
    ),
    ...stroke(line([19.4, 24], [28.6, 24]), '#fff3d9', 2.3),
    ...shine(15.4, 13.4, 3, 1.4),
  ],
  uncommon: [
    ...button(box(6, 6, 36, 36, 11), box(12.4, 12.4, 23.2, 23.2, 7), T.leaf),
    ...holes(FOUR, 2.5, T.leaf.rim),
    ...crossStitch('#fff3d9'),
    ...shine(13.6, 10.4, 3, 1.3, -20),
  ],
  rare: [
    ...button(scallop(24, 24, 20.4, 8, 3.2, 22.5), oval(24, 24, 12), T.blue),
    ...holes(FOUR, 2.5, T.blue.rim),
    ...crossStitch('#fff3d9'),
    ...shine(14.6, 11.6, 2.8, 1.3),
  ],
  epic: [
    ...solid(heart(24, 25, 41, 38), T.berry, { depth: 3.6 }),
    ...solid(
      heart(24, 24.4, 28, 25),
      tone(T.berry.shade, { light: T.berry.rim, shade: T.berry.base, rim: T.berry.rim }),
      { rim: 1.3, depth: 1.6 },
    ),
    ...holes(
      [
        [19.2, 19.6],
        [28.8, 19.6],
        [19.2, 28],
        [28.8, 28],
      ],
      2.4,
      T.berry.rim,
    ),
    ...stroke(line([19.2, 19.6], [28.8, 28]) + line([28.8, 19.6], [19.2, 28]), '#fff3d9', 2.3),
    ...shine(12.6, 14.4, 2.8, 1.4),
  ],
  legendary: [
    ...solid(star(24, 24, 22.4, 17.4, 12, 3.4), T.honey, { depth: 3 }),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6 - Math.PI / 2;
      return fill(oval(24 + Math.cos(a) * 17, 24 + Math.sin(a) * 17, 1.2), '#fff6cf');
    }).flat(),
    ...solid(oval(24, 24, 13.2), tone('#f59f1f', { light: '#a3590f', shade: '#ffc23d', rim: '#a3590f' }), {
      rim: 1.5,
      depth: 1.8,
    }),
    ...holes(FOUR, 2.5, '#7c3f08'),
    ...stroke(line([19, 19], [29, 29]) + line([29, 19], [19, 29]), '#ffffff', 2.4),
  ],
} satisfies Record<Rarity, Drawing>;
export const rarityIcons = Object.fromEntries(Object.entries(rarities).map(([k, d]) => [`button-${k}`, d])) as Record<
  `button-${Rarity}`,
  Drawing
>;

/** Stage marks: an empty place to sew on and a sewn button. */
export const starIcons = {
  'star-button': [
    ...solid(star(24, 25, 22, 13.6, 5, 7), T.honey, { depth: 3.4 }),
    ...holes(
      [
        [20, 21.6],
        [28, 21.6],
        [20, 29],
        [28, 29],
      ],
      2.2,
      T.honey.rim,
    ),
    ...stroke(line([20, 21.6], [28, 29]) + line([28, 21.6], [20, 29]), '#ffffff', 2.1),
    ...shine(17.4, 13.8, 1.7, 1),
  ],
  'star-empty': [
    ...solid(star(24, 25, 22, 13.6, 5, 7), tone('#efdfc2', { light: '#d3bd96', shade: '#fbf0db', rim: '#b89a6c' }), {
      depth: 2.4,
    }),
    ...fill(oval(20, 21.6, 1.7), '#c9ae82'),
    ...fill(oval(28, 21.6, 1.7), '#c9ae82'),
    ...fill(oval(20, 29, 1.7), '#c9ae82'),
    ...fill(oval(28, 29, 1.7), '#c9ae82'),
  ],
} satisfies Record<string, Drawing>;
