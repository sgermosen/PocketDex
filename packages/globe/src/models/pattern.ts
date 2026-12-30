/**
 * What the ground of a globe is sewn, laid or raked from: a quilt, floor boards, a tablecloth. Every pattern is a pure function of the
 * metres from home, so it is the same on every phone and has no seam between two chunks.
 */
import type { GroundPattern } from '@game/core';
import { hash32 } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import { Noise } from './noise.ts';
import { CHUNK_M } from './plan.ts';

/** One kind of pieces that never touch each other: metres to the border of the closest one, positive = on it. */
export type Pieces = (x: number, y: number) => number;

export interface Pattern {
  /** They lie on the first colour of the floor, or cover all of it with a dark seam between them. */
  pieces: readonly Pieces[];
  covers?: boolean;
  /** Which colour of the floor is seen at this point: 0, 1, 2... */
  colourAt(x: number, y: number): number;
  /** So many kinds of pieces, counted from the first one, are enough where nobody can tell them all apart. */
  far: number;
  /** Every piece is a cushion: darker where it is sewn on, light in the middle. */
  puffy?: boolean;
  /** Size of the squares when thread is sewn along the seams between them. */
  sewnM?: number;
}

/** A little oblique, because streets and paths like to run from north to south. */
const TURN = 0.31;
const [COS, SIN] = [Math.cos(TURN), Math.sin(TURN)];
const along = (x: number, y: number): number => x * COS + y * SIN;
const across = (x: number, y: number): number => y * COS - x * SIN;
/** The way back: from the lines of the pattern to metres from home. */
export const offPattern = (u: number, v: number): [x: number, y: number] => [u * COS - v * SIN, u * SIN + v * COS];

/** Distance to the middle of the closest one of all lines `every` metres, the first one at `first`. */
const fold = (v: number, first: number, every: number): number => {
  const t = (v - first) / every;
  return Math.abs(t - Math.round(t)) * every;
};
/** Metres to the border of a box with round corners, positive = inside. */
function inBox(u: number, v: number, halfU: number, halfV: number, round: number): number {
  const [a, b] = [u - halfU + round, v - halfV + round];
  return round - Math.min(Math.max(a, b), 0) - hypot(Math.max(a, 0), Math.max(b, 0));
}
const dice = (i: number, j: number): number => hash32('floor', i, j);

/** Squares in four groups like the fields of a chess board: inside of a group nobody is a neighbour of anybody. */
function squares(size: number, seam: number, round: number): Pieces[] {
  const half = (size - seam) / 2;
  return [0, 1, 2, 3].map((k) => {
    const [a, b] = [((k & 1) + 0.5) * size, ((k >> 1) + 0.5) * size];
    return (x, y) => inBox(fold(along(x, y), a, 2 * size), fold(across(x, y), b, 2 * size), half, half, round);
  });
}

/** Middles of the stitches along all seams between squares of this size, in a square of the map. */
export function* stitchesIn(
  { x0, y0 }: { x0: number; y0: number },
  size: number,
  every: number,
): Generator<{ x: number; y: number; alongU: boolean }> {
  const corners = [0, 1, 2, 3].map((k) => [x0 + (k & 1) * CHUNK_M, y0 + (k >> 1) * CHUNK_M] as const);
  const each = Math.floor(size / every);
  for (const alongU of [true, false]) {
    // the seam runs along `run`, and `line` counts the seams
    const runs = corners.map(([x, y]) => (alongU ? along(x, y) : across(x, y)) / size);
    const lines = corners.map(([x, y]) => (alongU ? across(x, y) : along(x, y)) / size);
    for (let line = Math.floor(Math.min(...lines)); line <= Math.max(...lines); line++) {
      for (let i = Math.floor(Math.min(...runs)); i <= Math.max(...runs); i++) {
        for (let k = 0; k < each; k++) {
          const run = (i + (k + 0.5) / each) * size;
          const [x, y] = alongU ? offPattern(run, line * size) : offPattern(line * size, run);
          if (x >= x0 && x < x0 + CHUNK_M && y >= y0 && y < y0 + CHUNK_M) yield { x, y, alongU };
        }
      }
    }
  }
}

/** Middles of all squares of this size whose middle lies in a square of the map, each with a number of its own. */
export function* patchesIn(
  { x0, y0 }: { x0: number; y0: number },
  size: number,
): Generator<[x: number, y: number, seed: number]> {
  const [mu, mv] = [
    along(x0 + CHUNK_M / 2, y0 + CHUNK_M / 2) / size,
    across(x0 + CHUNK_M / 2, y0 + CHUNK_M / 2) / size,
  ];
  const n = Math.ceil((CHUNK_M * Math.SQRT1_2) / size) + 1;
  for (let i = Math.floor(mu) - n; i <= mu + n; i++) {
    for (let j = Math.floor(mv) - n; j <= mv + n; j++) {
      const [x, y] = offPattern((i + 0.5) * size, (j + 0.5) * size);
      if (x >= x0 && x < x0 + CHUNK_M && y >= y0 && y < y0 + CHUNK_M) yield [x, y, dice(i, j)];
    }
  }
}

function quilt(): Pattern {
  const size = 16;
  return {
    pieces: [0, 3, 1, 2].map((k) => squares(size, 0.4, 2.2)[k]!),
    far: 2,
    covers: true,
    puffy: true,
    sewnM: size,
    colourAt(x, y) {
      const [i, j] = [Math.floor(along(x, y) / size), Math.floor(across(x, y) / size)];
      // four colours in a row, and every row begins one to three further on: no neighbours are ever the same
      return (i + 2 * (j & 1) + (dice(j >> 1, 7) % 2)) & 3;
    },
  };
}

/** A checked tablecloth: threads of two colours cross, and where both are coloured the square is full. */
function check(): Pattern {
  const size = 13;
  return {
    pieces: squares(size, 0, 0.01).slice(1).reverse(),
    far: 1,
    colourAt(x, y) {
      const [i, j] = [Math.floor(along(x, y) / size), Math.floor(across(x, y) / size)];
      return (i & 1) + (j & 1);
    },
  };
}

function boards(): Pattern {
  const [wide, long] = [6.4, 36];
  const place = (x: number, y: number): [row: number, column: number, u: number, v: number] => {
    const v = across(x, y) / wide;
    const row = Math.floor(v);
    const u = along(x, y) / long + (dice(row, 1) % 97) / 97;
    return [row, Math.floor(u), u, v];
  };
  return {
    pieces: [0, 1, 2, 3].map((k) => (x, y) => {
      // the closest row of this kind, and in it the closest board of this kind
      const v = across(x, y) / wide;
      const row = 2 * Math.round((v - 0.5 - (k & 1)) / 2) + (k & 1);
      const u = along(x, y) + ((dice(row, 1) % 97) / 97) * long;
      return inBox(
        fold(u, ((k >> 1) + 0.5) * long, 2 * long),
        Math.abs(v - row - 0.5) * wide,
        long / 2 - 0.14,
        wide / 2 - 0.14,
        0.01,
      );
    }),
    covers: true,
    far: 2,
    colourAt(x, y) {
      const [row, column] = place(x, y);
      return dice(row, column) % 4;
    },
  };
}

/** Bands whose border may swing. `swing` = metres to the side at this place. */
const bands =
  (every: number, share: number, swing: (u: number, v: number) => number): Pieces =>
  (x, y) => {
    const [u, v] = [along(x, y), across(x, y)];
    return (every * share) / 2 - fold(v + swing(u, v), 0, every);
  };

/** Up and down with the mower. */
function mown(): Pattern {
  const band = bands(17, 0.5, (u) => 5 * Math.sin(u / 46));
  return { pieces: [band], far: 1, colourAt: (x, y) => (band(x, y) > 0 ? 1 : 0) };
}
/** The roof of a big tent, with a scalloped hem. */
function tent(): Pattern {
  const band = bands(19, 0.5, () => 0);
  const hem: Pieces = (x, y) => band(x, y) + 1.1 * Math.abs(Math.sin((along(x, y) * Math.PI) / 6.5)) - 0.55;
  return { pieces: [hem], far: 1, colourAt: (x, y) => (hem(x, y) > 0 ? 1 : 0) };
}
/** What the last wave has left behind. */
function sand(): Pattern {
  const swing = (u: number, v: number): number =>
    3.2 * Math.sin(u / 11 + Math.sin(v / 37) * 2) + 1.6 * Math.sin(u / 5.3);
  const [wide, thin] = [bands(15, 0.42, swing), bands(15, 0.1, (u, v) => swing(u, v) + 5.6)];
  return {
    pieces: [wide, thin],
    far: 1,
    colourAt: (x, y) => (wide(x, y) > 0 ? 1 : thin(x, y) > 0 ? 2 : 0),
  };
}
/** Blown together by the wind: long soft waves, no two alike. */
function drifts(): Pattern {
  const swing = (u: number, v: number): number =>
    9 * Math.sin(u / 31 + 1.7 * Math.sin(v / 53)) + 4 * Math.sin(u / 13 + v / 29);
  const thick = (x: number, y: number): number => 2.6 * Math.sin(along(x, y) / 17 + across(x, y) / 23);
  const [deep, crest] = [bands(31, 0.4, swing), bands(31, 0.17, (u, v) => swing(u, v) + 10.5)];
  const [a, b]: Pieces[] = [(x, y) => deep(x, y) + thick(x, y), (x, y) => crest(x, y) + thick(x, y) * 0.7];
  return { pieces: [a!, b!], far: 2, colourAt: (x, y) => (a!(x, y) > 0 ? 1 : b!(x, y) > 0 ? 2 : 0) };
}
/** A carpet with the sky of the night in it. */
function stars(): Pattern {
  const [every, big] = [27, 6.4];
  const star = (u: number, v: number, r: number): number => {
    const l = hypot(u, v);
    const a = Math.abs((((((Math.atan2(u, v) / (2 * Math.PI)) * 5) % 1) + 1.5) % 1) - 0.5) * 2;
    return r * (0.52 + 0.48 * a ** 1.5) - l;
  };
  const at =
    (k: number): Pieces =>
    (x, y) => {
      const j = 2 * Math.round((across(x, y) / every - k) / 2) + k;
      const i = Math.round(along(x, y) / every - k / 2);
      const seed = dice(i, j);
      const [u, v] = [along(x, y) - (i + k / 2) * every, across(x, y) - j * every];
      const t = (seed % 63) / 10;
      return star(
        u * Math.cos(t) - v * Math.sin(t),
        u * Math.sin(t) + v * Math.cos(t),
        big * (0.6 + ((seed >>> 8) % 5) / 10),
      );
    };
  const pieces = [at(0), at(1)];
  return { pieces, far: 2, colourAt: (x, y) => (pieces[0]!(x, y) > 0 ? 1 : pieces[1]!(x, y) > 0 ? 2 : 0) };
}

/** Two kinds of felt, for a theme that names no pattern. */
function felt(): Pattern {
  const [large, small] = [new Noise(88, 88), new Noise(40, 40)];
  const patch: Pieces = (x, y) => 21 * large.at(x, y) + 5 * small.at(x, y) - 3;
  return { pieces: [patch], far: 1, colourAt: (x, y) => (patch(x, y) > 0 ? 1 : 0) };
}

const PATTERNS: Record<GroundPattern | 'felt', () => Pattern> = {
  quilt,
  mown,
  sand,
  check,
  tent,
  boards,
  drifts,
  stars,
  felt,
};
const made = new Map<string, Pattern>();

/** A phone with an old game may get a globe whose pattern it does not know yet. */
export function patternOf(name: GroundPattern | undefined): Pattern {
  const known = name && name in PATTERNS ? name : 'felt';
  let pattern = made.get(known);
  if (!pattern) {
    pattern = PATTERNS[known]();
    made.set(known, pattern);
  }
  return pattern;
}
