import { OUTLINES } from '../geometry/outlines.ts';
import { KIT } from '../kit/index.ts';
import { EYES } from '../paint/eyes.ts';
import { FINISHES } from '../paint/finishes.ts';
import { MOUTHS } from '../paint/mouths.ts';
import { PAINTS } from '../paint/patterns.ts';
import type { Look, PartSpec } from './types.ts';

/** One small recipe for every word of the vocabulary: pictures for artists, material for the tests. */
export interface Sample {
  title: string;
  look: Look;
  /** Turn of the model in degrees, for things on the back. */
  yaw?: number;
}

const PALETTE = { a: '#f2d6b3', b: '#e2705c', c: '#6fb7c9' };

/** A plain egg, raised for parts that need room below. */
const dummy = (up = 0, mat = 'vinyl'): PartSpec => ({
  id: 'body',
  shape: 'lathe',
  prof: [
    [0, 0.05 + up],
    [0.4, 0.05 + up, 0.2],
    [0.5, 0.46 + up, 0.4],
    [0.36, 0.98 + up, 0.34],
    [0, 1.02 + up],
  ],
  c: 'a',
  mat,
});

const HIGH: Record<string, number> = { leg: 0.32, tentacles: 0.12, roots: 0.06, slug: 0.08 };
const FACES: Record<string, Look['face']> = {
  beak: { mouth: false },
  trunk: { mouth: false },
  snout: { mouthY: -0.24, eye: { size: 0.13 } },
  moustache: { mouthY: -0.19 },
  eyestalk: { on: ['eyestalk', 'body'] },
};
/** Parts that are seen best from the side or from behind. */
const YAW: Record<string, number> = {
  ...{
    crest: 62,
    tail: 128,
    backpack: 150,
    shell: 128,
    cape: 150,
    wing: -40,
    windkey: 140,
    roll: 128,
    slug: 48,
    spikes: 62,
  },
  ...{ sail: -30, feather: -30, tuft: 40, mane: -12 },
};
/** Parts that look at the viewer need a place without a face. */
const FACELESS = /^(knob|speaker|lens)$/;

const kitLook = (name: string): Look => ({
  pal: PALETTE,
  parts: [dummy(HIGH[name]), { use: name, ...KIT[name].example }],
  ...(FACELESS.test(name) ? {} : { face: { eye: { kind: 'round', size: 0.14 }, ...FACES[name] } }),
});

const paintLook = (name: string): Look => {
  const { about, example } = PAINTS[name];
  const flat = /flat part/.test(about);
  return {
    pal: PALETTE,
    parts: [
      flat
        ? {
            id: 'body',
            shape: 'slab',
            out: 'rect',
            radius: 0.14,
            size: [1, 1],
            depth: 0.16,
            bevel: 0.06,
            at: [0, 0.55, 0],
            c: 'a',
            paint: [example],
          }
        : { ...dummy(), paint: [example] },
    ],
  };
};

const finishLook = (mat: string): Look => ({
  pal: {
    a: /metal/.test(mat)
      ? '#eab54a'
      : /steel/.test(mat)
        ? '#c9ced6'
        : /glass|gel|gauze/.test(mat)
          ? '#cfe9ff'
          : '#f0a47c',
    b: '#6fb7c9',
  },
  parts: [
    { id: 'body', shape: 'ball', r: [0.44, 0.42, 0.44], at: [0, 0.44, 0], c: 'a', mat },
    { shape: 'ring', R: 0.3, r: 0.075, at: [0, 0.9, 0], c: 'b', mat },
    ...(/glass|gel/.test(mat) ? [{ shape: 'ball', r: 0.13, at: [0, 0.42, 0], c: '#e2705c', mat: 'gloss' }] : []),
  ],
});

const faceLook = (face: Look['face']): Look => ({ pal: { a: '#9fd0c4', b: '#e2705c' }, parts: [dummy()], face });

const outlineLook = (out: string): Look => ({
  pal: PALETTE,
  parts: [
    out === 'moon'
      ? {
          id: 'body',
          shape: 'slab',
          out: 'circle',
          size: [1, 1],
          depth: 0.14,
          bevel: 0.05,
          at: [0, 0.52, 0],
          c: 'a',
          paint: [{ p: 'icons', shape: out, c: 'b', at: [[0.5, 0.5, 0.6]] }],
        }
      : out === 'puzzle'
        ? { id: 'body', shape: 'cutout', out, size: [0.96, 0.96], depth: 0.16, bevel: 0.03, at: [0, 0.52, 0], c: 'b' }
        : {
            id: 'body',
            shape: 'slab',
            out,
            size: [0.96, 0.96],
            depth: 0.16,
            bevel: 0.07,
            puff: 0.05,
            at: [0, 0.52, 0],
            c: 'b',
          },
  ],
});

const all = (names: Record<string, unknown>, look: (name: string) => Look): Sample[] =>
  Object.keys(names).map((title) => ({ title, look: look(title) }));

export const SAMPLES: Record<string, () => Sample[]> = {
  kit: () => all(KIT, kitLook).map((sample) => ({ ...sample, yaw: YAW[sample.title] })),
  paint: () => all(PAINTS, paintLook),
  finish: () => all(FINISHES, finishLook),
  eyes: () => all(EYES, (kind) => faceLook({ eye: { kind, size: 0.17, iris: '#e2a13c' } })),
  mouths: () =>
    all(MOUTHS, (mouth) =>
      faceLook({ mouth, mouthSize: 0.2, mouthY: -0.24, eye: { kind: 'bead', size: 0.07 }, blush: false }),
    ),
  outlines: () => all(OUTLINES, outlineLook),
};
