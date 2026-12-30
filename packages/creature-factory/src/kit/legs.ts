import { clamp, range } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead, circle, rod } from './build.ts';
import type { Fit } from './fit.ts';
import { definePart } from './part.ts';

/** Legs, shoes, claws, tentacles, roots: how a creature stands. Everything here ends on the floor by itself. */
const finish = arg.maybe.finish('finish; the finish of the whole creature when left out');

/** Where a leg leaves the underside of the figure. */
function hip(fit: Fit, x?: number, z?: number, h?: number): number[] {
  const low = fit.section(fit.bottom + 0.05);
  const aside = x ?? clamp(low.w * 0.5, 0.07, 0.3);
  const ahead = z ?? low.z;
  return [aside, h ?? Math.max(0.08, (fit.under(aside, ahead) ?? fit.bottom) + 0.03), ahead];
}

const LEGS = ['plain', 'bird', 'web', 'hoof', 'stilt'] as const;

export const leg = definePart({
  about: 'pair of legs from the underside of a raised body down to the floor; build the body higher to make room',
  place: { id: 'leg', mirror: true, bone: 'root' },
  args: {
    kind: arg.choice('plain', LEGS, 'plain foot, bird toes, webbed duck foot, hoof, or a stilt without a foot'),
    r: arg.number(0.05, 'thickness'),
    x: arg.maybe.number('distance from the middle'),
    z: arg.maybe.number('how far in front; use two pairs with z 0.2 and -0.2 for four legs'),
    h: arg.maybe.number('length; reaches the body when left out'),
    knee: arg.number(0, 'how far the knee sticks out to the front'),
    yaw: arg.number(12, 'turned out, in degrees'),
    c: arg.fade('a', 'colour'),
    footC: arg.maybe.color('colour of the foot'),
    size: arg.number(1, 'size of the foot'),
    bands: arg.maybe.bands('rings: socks, stripes'),
    mat: finish,
  },
  example: { kind: 'web', c: '#ff9d3c', r: 0.035 },
  make({ kind, r, x, z, h, knee, yaw, c, footC, size, bands, mat }, fit) {
    const at = hip(fit, x, z, h);
    const long = at[1];
    const s = size * Math.max(r, 0.035);
    const foot = footC ?? (Array.isArray(c) ? c[0] : c);
    const toe = (angle: number, len: number): PartSpec => ({
      at: [0, -long + s * 0.62, 0],
      rot: [0, angle, 0],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, s * 0.3, 0],
            [0, s * 0.1, len * 0.5],
            [0, 0, len],
          ],
          r: [s * 0.62, s * 0.6, s * 0.5],
          c: foot,
          mat,
          nu: 9,
        },
      ],
    });
    const feet: Record<string, () => PartSpec[]> = {
      plain: () => [
        {
          shape: 'ball',
          r: [s * 1.75, s * 1.35, s * 2.6],
          at: [0, -long + s * 0.95, s * 1.1],
          deform: [['sit', 0.2, 0.12]],
          c: foot,
          mat,
        },
      ],
      bird: () => [toe(0, s * 4.2), toe(-38, s * 3.6), toe(38, s * 3.6), toe(180, s * 2)],
      web: () => [
        {
          shape: 'slab',
          out: [
            [0.12, -0.5, 0.05],
            [0.5, 0.36, 0.08],
            [0.24, 0.3, 0.1],
            [0, 0.5, 0.08],
            [-0.24, 0.3, 0.1],
            [-0.5, 0.36, 0.08],
            [-0.12, -0.5, 0.05],
          ],
          size: [s * 5.4, s * 5.8],
          depth: s * 1.1,
          bevel: s * 0.5,
          puff: [s * 0.35, 0],
          at: [0, -long + s * 0.55, s * 1.9],
          rot: [-90, 0, 180],
          c: foot,
          mat,
          nu: 26,
        },
      ],
      hoof: () => [
        {
          shape: 'lathe',
          prof: [
            [0, 0],
            [r * 1.95, 0, r * 0.2],
            [r * 1.45, r * 2, r * 0.3],
            [r * 0.9, r * 2.2],
          ],
          at: [0, -long, r * 0.2],
          stretch: [1, 1, 1.12],
          c: footC ?? '#5b4038',
          mat: 'gloss',
          nu: 16,
        },
      ],
      stilt: () => [],
    };
    const end = kind === 'stilt' ? r * 0.6 : kind === 'hoof' ? r * 1.6 : s * 0.8;
    return {
      at,
      rot: [0, kind === 'stilt' ? 0 : yaw, 0],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, r, 0],
            [0, -(long - end) * 0.5, knee],
            [0, -(long - end), 0],
          ],
          r: kind === 'stilt' ? [r * 1.25, r, r * 0.62] : kind === 'hoof' ? [r * 1.3, r, r * 1.15] : r,
          c,
          bands,
          mat,
          nu: 12,
        },
        ...(feet[kind] ?? feet.plain)(),
      ],
    };
  },
});

const SHOES = ['sneaker', 'slipper', 'sandal', 'clog', 'lady'] as const;

export const shoe = definePart({
  about: 'pair of shoes under the figure or at the end of legs (give x, z)',
  place: { id: 'shoeFoot', mirror: true, bone: 'root' },
  args: {
    kind: arg.choice(
      'sneaker',
      SHOES,
      'sneaker, slipper with pom-pom, sandal (flip-flop), wooden clog, lady (dance shoe)',
    ),
    size: arg.number(1, 'scale; 1 is about 0.36 long'),
    x: arg.maybe.number('distance from the middle'),
    z: arg.maybe.number('how far in front'),
    yaw: arg.number(14, 'turned out, in degrees'),
    c: arg.color('b', 'colour'),
    c2: arg.maybe.color('sole, laces, strap, pom-pom'),
    mat: arg.maybe.finish('finish'),
  },
  example: { kind: 'sneaker', c: 'b' },
  make({ kind, size: s, x, z, yaw, c, c2, mat }, fit) {
    const under = fit.stance(0.2 * s);
    const at = [x ?? clamp(under.w * 0.56, 0.14 * s, 0.34), 0, z ?? under.z + under.d * 0.36];
    const second = c2 ?? '#fff6e6';
    const flat = (w: number, l: number, h: number, color: string, finishOf: string): PartSpec => ({
      shape: 'slab',
      out: 'circle',
      size: [w, l],
      depth: h,
      bevel: h * 0.4,
      at: [0, h / 2, 0.03],
      rot: [-90, 0, 0],
      c: color,
      mat: finishOf,
    });
    const upper = (open: number): PartSpec => ({
      shape: 'ball',
      r: [0.115, 0.11, 0.165],
      sq: [2.4, 2.1],
      at: [0, 0.075, 0.035],
      deform: [['lean', 0, open, 1.2]],
      c,
      mat: mat ?? 'vinyl',
    });
    const parts: Record<string, () => PartSpec[]> = {
      sneaker: () => [
        flat(0.26, 0.37, 0.055, second, 'rubber'),
        upper(-0.05),
        bead([0, 0.06, 0.14], [0.1, 0.06, 0.075], second, 'rubber', { half: false }),
        ...[0.05, 0.095].map((d) =>
          rod([-0.055, 0.118 + d * 0.62, 0.155 - d], [0.055, 0.118 + d * 0.62, 0.155 - d], 0.011, second, 'cloth'),
        ),
        { shape: 'ring', R: [0.075, 0.085], r: 0.022, at: [0, 0.17, -0.04], rot: [8, 0, 0], c, mat: 'cloth' },
      ],
      slipper: () => [
        flat(0.25, 0.36, 0.05, `${c}-22`, 'matte'),
        upper(0),
        { shape: 'fluff', r: 0.055, bumps: 12, amp: 0.3, at: [0, 0.175, 0.1], c: second, mat: 'flock' },
      ],
      sandal: () => [
        flat(0.24, 0.38, 0.05, c, mat ?? 'rubber'),
        ...[-1, 1].map((k) => ({
          shape: 'tube',
          path: [
            [0, 0.05, 0.13],
            [k * 0.05, 0.12, 0.06],
            [k * 0.105, 0.05, -0.02],
          ],
          r: 0.018,
          c: second,
          mat: 'rubber',
          nu: 8,
        })),
      ],
      clog: () => [
        {
          shape: 'tube',
          path: [
            [0, 0.09, -0.14],
            [0, 0.095, 0],
            [0, 0.085, 0.13],
            [0, 0.15, 0.24],
          ],
          r: [0.085, 0.12, 0.09, 0.022],
          deform: [['sit', 0.18, 0.1]],
          c,
          mat: mat ?? 'wood',
        },
      ],
      lady: () => [
        flat(0.17, 0.3, 0.03, `${c}-20`, 'gloss'),
        { ...upper(-0.03), r: [0.08, 0.08, 0.145], at: [0, 0.055, 0.03], mat: mat ?? 'gloss' },
        {
          shape: 'loop',
          out: 'circle',
          size: [0.15, 0.09],
          r: 0.012,
          at: [0, 0.12, -0.05],
          rot: [-62, 0, 0],
          c,
          mat: 'gloss',
        },
      ],
    };
    return { at, rot: [0, yaw, 0], scale: s, parts: (parts[kind] ?? parts.sneaker)() };
  },
});

export const fin = definePart({
  about: 'pair of flat fins or flippers at the sides: fish, penguins, seals',
  place: { id: 'fin', mirror: true, move: ['sway', 9, 0.6], cheer: [0, 0, 46], droop: [0, 0, -14] },
  args: {
    size: arg.numbers([0.2, 0.36], '[width, length]'),
    up: arg.number(-30, 'degrees above horizontal, negative hangs down'),
    fwd: arg.number(16, 'degrees towards the viewer'),
    out: arg.choice('drop', [], 'outline: drop, leaf, wing, shell...'),
    c: arg.fade('a', 'colour'),
    paint: arg.maybe.paint('paint layers'),
    mat: finish,
  },
  example: { c: 'b' },
  make({ size: [w, l], up, fwd, out, c, paint, mat }, fit) {
    return {
      on: { p: fit.trunk, az: 84, y: fit.trunk === 'torso' ? 0.68 : 0.42, sink: 0.05 },
      rot: [fwd, 0, up],
      parts: [
        {
          shape: 'slab',
          out,
          size: [w, l],
          depth: 0.07,
          bevel: 0.032,
          puff: 0.012,
          at: [0, l * 0.46, 0],
          rot: [0, 0, out === 'drop' ? 180 : 0],
          c,
          paint,
          mat,
          deform: [['wrap', 0.7]],
          nu: 28,
        },
      ],
    };
  },
});

export const claw = definePart({
  about: 'pair of arms with crab pincers that open when the creature is happy',
  place: { id: 'claw', mirror: true, move: ['sway', 5, 0.4, 0.25], cheer: [0, 0, 60], droop: [0, 0, -20] },
  args: {
    size: arg.number(0.24, 'length of the pincer'),
    len: arg.number(0.2, 'length of the arm'),
    r: arg.number(0.05, 'thickness of the arm'),
    open: arg.number(26, 'degrees between the two halves'),
    up: arg.number(24, 'degrees above horizontal'),
    c: arg.fade('a', 'colour'),
    clawC: arg.maybe.color('colour of the pincer'),
    mat: finish,
  },
  example: { clawC: 'b' },
  make({ size: s, len, r, open, up, c, clawC, mat }, fit) {
    const shell = clawC ?? c;
    const half = (k: number, thick: number): PartSpec => ({
      rot: [0, 0, (-k * open) / 2],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, 0, 0],
            [k * s * 0.24, s * 0.34, 0],
            [k * s * 0.24, s * 0.72, 0.01],
            [k * s * 0.02, s, 0.02],
          ],
          r: [s * 0.2, s * 0.24 * thick, s * 0.17 * thick, s * 0.03],
          asp: [1, 0.86],
          c: shell,
          mat,
          nu: 14,
        },
      ],
    });
    return {
      on: { p: fit.trunk, az: 80, y: fit.trunk === 'torso' ? 0.74 : 0.42, sink: 0.04 },
      rot: [24, 0, up],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, -0.02, 0],
            [0.04, len * 0.55, 0],
            [0, len, 0],
          ],
          r: [r * 1.1, r, r * 1.2],
          c,
          mat,
        },
        {
          at: [0, len, 0],
          parts: [bead([0, s * 0.08, 0], [s * 0.26, s * 0.22, s * 0.22], shell, mat), half(1, 1), half(-1, 0.74)],
        },
      ],
    };
  },
});

export const tentacles = definePart({
  about: 'curly arms all around the base: octopus, jellyfish, squid, cables',
  place: { id: 'tentacles' },
  args: {
    n: arg.number(6, 'how many'),
    len: arg.number(0.44, 'length'),
    r: arg.number(0.085, 'thickness at the root'),
    curl: arg.number(1, 'how much the tips roll up'),
    c: arg.fade('a', 'colour'),
    tip: arg.maybe.color('dipped tips'),
    mat: finish,
  },
  example: { tip: 'b' },
  make({ n, len, r, curl, c, tip, mat }, fit) {
    const base = fit.section(fit.bottom + 0.08);
    const one = (i: number): PartSpec => {
      const long = len * (0.92 + 0.16 * ((i * 7) % 3));
      return {
        shape: 'tube',
        path: [
          [0, 0.16, -r],
          [0, r * 1.15, long * 0.24],
          [0, r * 0.9, long * 0.6],
          [0, r * (0.9 + curl * 0.7), long * 0.95],
          [0, r * (0.9 + curl * 1.9), long * 1.0],
          [0, r * (0.9 + curl * 2.5), long * 0.8],
          [0, r * (0.9 + curl * 1.9), long * 0.68],
        ],
        r: [r * 1.15, r, r * 0.82, r * 0.64, r * 0.5, r * 0.4, r * 0.26],
        c,
        ...(tip ? { bands: [[0.66, 1, tip]] as PartSpec['bands'] } : {}),
        mat,
        nu: 12,
        nv: 18,
      };
    };
    const all = circle(n, [base.w * 0.62, base.d * 0.62], 0, one, 180 / n);
    // two groups swing against each other, which looks like every arm moves on its own
    const half = (rest: number) => all.filter((_, i) => i % 2 === rest);
    return {
      at: [base.x, 0, base.z],
      parts: [0, 1].map((k) => ({
        id: `tentacles${k}`,
        bone: 'root',
        move: ['sway', 5, 0.4, k * 0.5, 1],
        parts: half(k),
      })) as PartSpec[],
    };
  },
});

export const roots = definePart({
  about: 'tree roots or drips of wax that spread on the floor around the base',
  place: { id: 'roots', bone: 'root' },
  args: {
    n: arg.number(5, 'how many'),
    len: arg.number(0.26, 'how far they reach'),
    r: arg.number(0.07, 'thickness at the trunk'),
    c: arg.fade('a', 'colour'),
    mat: finish,
  },
  example: { c: 'a-10' },
  make({ n, len, r, c, mat }, fit) {
    const base = fit.section(fit.bottom + 0.1);
    return {
      at: [base.x, 0, base.z],
      parts: circle(
        n,
        [base.w * 0.8, base.d * 0.8],
        0,
        (i) => {
          const wiggle = (i % 2 ? 1 : -1) * len * 0.22;
          return {
            shape: 'tube',
            path: [
              [0, r * 2.6, -r * 0.8],
              [0, r * 1.1, len * 0.26],
              [wiggle * 0.5, r * 0.55, len * 0.62],
              [wiggle, r * 0.22, len * (0.9 + 0.2 * ((i * 5) % 3) * 0.5)],
            ],
            r: [r * 1.25, r, r * 0.66, r * 0.26],
            c,
            mat,
            nu: 10,
          };
        },
        24,
      ),
    };
  },
});

export const slug = definePart({
  about: 'snail foot: a long soft sole that carries the body and ends in a tail',
  place: { id: 'slug', bone: 'root' },
  args: {
    w: arg.maybe.number('half width'),
    len: arg.number(1.1, 'length compared to the width of the figure'),
    h: arg.number(0.13, 'height'),
    side: arg.number(1, "the tail shows on the viewer's right (1) or left (-1)"),
    c: arg.fade('a', 'colour'),
    frill: arg.maybe.color('wavy hem'),
    mat: finish,
  },
  example: { c: 'b', frill: 'b+20' },
  make({ w, len, h, side: k, c, frill, mat }, fit) {
    const base = fit.section(fit.bottom + 0.08);
    const wide = w ?? base.w * 0.82;
    const l = len * wide;
    const path = [
      [-k * wide * 0.12, h * 0.52, l * 0.62],
      [0, h * 0.55, l * 0.1],
      [k * wide * 0.4, h * 0.5, -l * 0.5],
      [k * wide * 1.15, h * 0.34, -l * 0.86],
      [k * wide * 1.85, h * 0.2, -l * 0.72],
    ];
    const sole = (r: number[], up: number, color: PartSpec['c'], more: Partial<PartSpec> = {}): PartSpec => ({
      shape: 'tube',
      path: path.map(([x, y, z]) => [x, y * up, z]),
      r: r.map((v) => v * wide),
      asp: [1, (h * up) / wide],
      up: [0, 1, 0],
      c: color,
      mat,
      ...more,
    });
    return {
      at: [base.x, 0, base.z],
      parts: [
        sole([0.72, 0.96, 0.82, 0.46, 0.1], 1, c, { nu: 24 }),
        ...(frill ? [sole([0.86, 1.1, 0.95, 0.56, 0.12], 0.34, frill, { nu: 24, nv: 26 })] : []),
      ],
    };
  },
});

export const pods = definePart({
  about: 'rows of tiny round feet: caterpillars, bugs, trains, long cushions',
  place: { id: 'podsFoot', mirror: true, bone: 'root' },
  args: {
    n: arg.number(3, 'pairs'),
    r: arg.number(0.07, 'size of a foot'),
    x: arg.maybe.number('distance from the middle'),
    from: arg.maybe.number('z of the first pair'),
    to: arg.maybe.number('z of the last pair'),
    c: arg.fade('b', 'colour'),
    mat: finish,
  },
  example: { n: 3 },
  make({ n, r, x, from, to, c, mat }, fit) {
    const under = fit.stance(r);
    const [front, back] = [from ?? under.z + under.d * 0.72, to ?? under.z - under.d * 0.6];
    return {
      at: [x ?? under.w * 0.66, r * 0.75, 0],
      parts: range(n).map((i) => ({
        shape: 'ball',
        r: [r, r * 0.82, r * 1.15],
        at: [0, 0, front + ((back - front) * i) / Math.max(1, n - 1)],
        c,
        mat,
        nu: 14,
        nv: 9,
      })),
    };
  },
});
