/** A parcel in pieces, so that each of them can fall away by itself. Drawings without React, on the grid of the icons. */
import type { Drawing, Tone } from '../../ui/icons/draw.ts';
import { box, cord, fill, inside, oval, shine, solid, star, stroke, T, tone } from '../../ui/icons/draw.ts';
import { mix, toHsl } from '../../ui/theme/colour-math.ts';

const BODY = box(7, 21, 34, 24, 3);
const LID = box(4.4, 14.4, 39.2, 9.4, 3);
/** Little stars on the paper, each with its place and how it is turned. */
const STARS = [
  [11.6, 28.6, 0],
  [16.4, 36.4, 20],
  [11, 42, -12],
  [32.2, 30.4, 14],
  [37.2, 37, -8],
  [32.4, 42.6, 24],
  [37.6, 26.4, 40],
] as const;
const STARS_ON_LID = [
  [9.6, 18.6, 12],
  [15.8, 20.2, -18],
  [32.6, 18.4, 0],
  [38.8, 20, 26],
] as const;
const printed = (places: readonly (readonly [number, number, number])[], size: number, colour: string): Drawing =>
  places.flatMap(([x, y, turn]) => fill(star(x, y, size, size * 0.5, 5, 0.5, turn - 90), colour));

const LOOPS = [
  'M24 13.4C19 3.6 8.8 2.6 9.8 9.2C10.6 13.8 18 14.6 24 13.4Z',
  'M24 13.4C29 3.6 39.2 2.6 38.2 9.2C37.4 13.8 30 14.6 24 13.4Z',
] as const;
const ENDS = ['M22.8 13.8C21 18 17.6 19.4 15.4 22.8', 'M25.2 13.8C27 18 30.4 19.4 32.6 22.8'] as const;

export interface ParcelArt {
  /** The dark inside, seen when the lid is gone. */
  inside: Drawing;
  /** The paper in one piece, for as long as it holds: two halves that only touch let a fine line shine through. */
  body: Drawing;
  /** It tears in the middle and falls away to both sides. */
  left: Drawing;
  right: Drawing;
  lid: Drawing;
  bow: Drawing;
  /** All of it, closed: for a parcel that only stands or travels somewhere. */
  whole: Drawing;
}

const made = new Map<string, ParcelArt>();
/** Wrapped in the favourite colour of whoever sends it. */
export function parcelArt(colour: string): ParcelArt {
  const known = made.get(colour);
  if (known) return known;
  const paper = tone(colour);
  const print = mix(paper.light, '#ffffff', 0.35);
  const thread = threadFor(colour);
  const band = (d: string): Drawing => solid(d, thread, { rim: 1.5, depth: 1.2 });
  const body = [
    ...solid(BODY, paper, { depth: 3 }),
    ...inside(BODY, printed(STARS, 2.1, print)),
    ...band('M20 21H28V45H20Z'),
    // the shadow of the lid
    ...inside(BODY, fill(box(4, 20, 40, 6.2), paper.rim, 0.32)),
    ...stroke(BODY, paper.rim, 2.1),
  ];
  const pieces: Omit<ParcelArt, 'whole' | 'body'> = {
    inside: [
      ...solid(box(7, 18, 34, 12, 3), dark(paper), { depth: 1.4 }),
      ...inside(box(7, 18, 34, 12, 3), fill(oval(24, 28, 15, 5), '#fff3d9', 0.28)),
    ],
    left: inside(box(0, 0, 24, 48), body),
    right: inside(box(24, 0, 24, 48), body),
    lid: [
      ...solid(LID, paper, { depth: 2.2 }),
      ...inside(LID, printed(STARS_ON_LID, 1.9, print)),
      ...band('M20 14.4H28V23.8H20Z'),
      ...stroke(LID, paper.rim, 2.1),
      ...shine(9.2, 16.8, 2.2, 0.9, 0, 0.6),
    ],
    bow: [
      ...ENDS.flatMap((d) => cord(d, thread, 2.6)),
      ...LOOPS.flatMap((d) => solid(d, thread, { rim: 1.9, depth: 1.8 })),
      ...stroke('M13 8.8C15.4 9 18 10.4 20.4 11.8M35 8.8C32.6 9 30 10.4 27.6 11.8', thread.rim, 1.2, 0.55),
      ...solid(oval(24, 13, 3.4, 3.1), thread, { rim: 1.9, depth: 1 }),
    ],
  };
  const art: ParcelArt = { ...pieces, body, whole: [...body, ...pieces.lid, ...pieces.bow] };
  made.set(colour, art);
  return art;
}

/** Yellow thread cannot be seen on yellow paper. */
const threadFor = (paper: string): Tone => {
  const { h, s } = toHsl(paper);
  return s > 0.3 && h > 22 && h < 62 ? T.berry : T.honey;
};
const dark = (paper: Tone): Tone => tone(mix(paper.rim, '#2b2540', 0.35));
