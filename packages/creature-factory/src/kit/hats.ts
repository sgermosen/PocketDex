import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { definePart } from './part.ts';

/** Hat profiles in units of the head opening: [radius, height, fillet]. */
const PROFILES: Record<string, number[][]> = {
  bowler: [
    [1, 0],
    [1.46, 0, 0.03],
    [1.46, 0.09, 0.03],
    [1.02, 0.12, 0.05],
    [1, 0.94, 0.66],
    [0, 0.97],
  ],
  top: [
    [1, 0],
    [1.46, 0, 0.03],
    [1.46, 0.09, 0.03],
    [0.98, 0.12, 0.04],
    [1.08, 1.25, 0.08],
    [0, 1.27],
  ],
  straw: [
    [1, 0],
    [1.9, -0.1, 0.04],
    [1.9, 0, 0.04],
    [1.02, 0.12, 0.05],
    [0.92, 0.62, 0.15],
    [0, 0.66],
  ],
  beret: [
    [0.86, 0],
    [0.9, 0.1, 0.03],
    [1.4, 0.24, 0.18],
    [1.05, 0.52, 0.25],
    [0, 0.56],
  ],
  chef: [
    [0.94, 0],
    [0.98, 0.52, 0.02],
    [1.4, 0.82, 0.3],
    [1.1, 1.24, 0.35],
    [0, 1.3],
  ],
  cap: [
    [1, 0],
    [1.03, 0.82, 0.64],
    [0, 0.84],
  ],
  party: [
    [1, 0],
    [0.94, 0.05, 0.03],
    [0.07, 1.75, 0.03],
    [0, 1.77],
  ],
  witch: [
    [1, 0],
    [2, -0.08, 0.04],
    [2, 0.02, 0.04],
    [0.98, 0.14, 0.06],
    [0.55, 0.95, 0.2],
    [0.08, 1.75, 0.05],
    [0, 1.78],
  ],
  helmet: [
    [1.06, -0.05],
    [1.12, 0, 0.03],
    [1.12, 0.1, 0.03],
    [1.02, 0.14, 0.04],
    [1.0, 0.86, 0.8],
    [0, 0.92],
  ],
};
const KINDS = [...Object.keys(PROFILES), 'crown'];
const FINISH: Record<string, string> = {
  crown: 'metal',
  chef: 'cloth',
  straw: 'knit',
  party: 'paper',
  helmet: 'gloss',
};

function crown(r: number, c: string, jewel: string, mat: string): PartSpec[] {
  const parts: PartSpec[] = [
    {
      shape: 'lathe',
      prof: [
        [r, 0],
        [r * 1.06, 0.02, 0.01],
        [r * 1.1, r * 0.42, 0.01],
        [r * 1.02, r * 0.42, 0.01],
        [r * 0.96, 0.02],
      ],
      c,
      mat,
    },
  ];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const x = Math.sin(angle) * r * 1.06;
    const z = Math.cos(angle) * r * 1.06;
    parts.push(
      {
        shape: 'lathe',
        prof: [
          [r * 0.27, 0],
          [r * 0.03, r * 0.5],
        ],
        stretch: [1, 1, 0.42],
        at: [x, r * 0.36, z],
        rot: [0, (angle * 180) / Math.PI, 0],
        c,
        mat,
        nu: 8,
        nv: 3,
      },
      { shape: 'ball', r: r * 0.1, at: [x, r * 0.92, z], c: jewel, mat: 'gloss', nu: 9, nv: 6 },
    );
  }
  return parts;
}

export const hat = definePart({
  about: 'hat; every kind has its own natural finish',
  place: { id: 'hat' },
  args: {
    kind: arg.choice('bowler', KINDS, 'shape of the hat'),
    r: arg.maybe.number('radius of the opening; fits the head when left out'),
    c: arg.color('b', 'colour'),
    band: arg.maybe.color('ribbon, peak of the cap, pom-pom of the party hat, jewels of the crown'),
    paint: arg.maybe.paint('paint layers'),
    bands: arg.maybe.bands('rings'),
    mat: arg.maybe.finish('finish'),
  },
  example: { kind: 'bowler', band: 'a' },
  make({ kind, r: given, c, band, paint, bands, mat, free }, fit) {
    const finish = mat ?? FINISH[kind] ?? 'flock';
    const r = given ?? (free ? fit.hatSize : 0.26);
    const on = { at: 'top', sink: fit.top - fit.seat(r) };
    if (kind === 'crown') return { on, parts: crown(r, c, band ?? `${c}+20`, finish) };
    const profile = PROFILES[kind];
    if (!profile) throw new Error(`Unknown hat "${kind}"`);
    const parts: PartSpec[] = [
      {
        shape: 'lathe',
        prof: profile.map(([x, y, f]) => [x * r, y * r, (f ?? 0) * r]),
        c,
        paint,
        bands,
        mat: finish,
        ...(kind === 'chef' ? { flute: { n: 9, a: 0.09, crest: true, from: 0.3, to: 1.3 } } : {}),
        ...(kind === 'witch' ? { deform: [['lean', r * 0.5, 0, 3]] } : {}),
      },
    ];
    if (band && kind !== 'party') {
      const at = [0, r * 0.24, 0];
      const R = r * (kind === 'chef' ? 0.97 : 1.02);
      parts.push({ shape: 'ring', R, r: r * 0.1, asp: [0.5, 1.1], at, c: band, mat: 'satin' });
    }
    if (kind === 'cap') {
      parts.push({
        shape: 'slab',
        out: 'circle',
        size: [r * 1.7, r * 1.2],
        depth: r * 0.12,
        bevel: r * 0.05,
        at: [0, r * 0.03, r * 0.98],
        rot: [-76, 0, 0],
        c: band ?? `${c}-20`,
        mat: 'gloss',
      });
    }
    if (kind === 'party') {
      parts.push({
        shape: 'fluff',
        r: r * 0.24,
        bumps: 14,
        amp: 0.3,
        at: [0, r * 1.8, 0],
        c: band ?? '#ffffff',
        mat: 'flock',
      });
    }
    if (kind === 'beret') {
      parts.push({
        shape: 'tube',
        path: [
          [0, r * 0.5, 0],
          [0.01, r * 0.78, 0],
        ],
        r: r * 0.07,
        c,
        mat: finish,
      });
    }
    return { on, parts };
  },
});
