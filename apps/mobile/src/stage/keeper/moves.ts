/** Skeleton and clips of the keeper. A pose is a handful of angles; the clips are sampled into key frames. */
import type { GlbAnimation, Quat } from '@game/glb';
import type { Joint } from '../clay/kit.ts';
import type { V3 } from '../math.ts';
import { clamp, smooth } from '../math.ts';
import type { Build } from './build.ts';

/** Numbers of the joints, in the order of the skeleton. */
export const J = {
  root: 0,
  body: 1,
  head: 2,
  armL: 3,
  armR: 4,
  legL: 5,
  legR: 6,
  eyes: 7,
  lamp: 8,
  wheels: 9,
} as const;

export function skeletonOf(b: Build): Joint[] {
  return [
    { name: 'root', parent: -1, at: [0, 0, 0] },
    { name: 'body', parent: J.root, at: [0, b.hip, 0] },
    { name: 'head', parent: J.body, at: [0, b.neck, 0] },
    // the left hand of the keeper is on the right side of the picture
    { name: 'armL', parent: J.body, at: [b.shoulder, b.arms, 0] },
    { name: 'armR', parent: J.body, at: [-b.shoulder, b.arms, 0] },
    { name: 'legL', parent: J.body, at: [b.stance, b.hip, 0] },
    { name: 'legR', parent: J.body, at: [-b.stance, b.hip, 0] },
    { name: 'eyes', parent: J.head, at: [0, b.eyes, 0] },
    { name: 'lamp', parent: J.armR, at: b.hand },
    { name: 'wheels', parent: J.root, at: [0, b.wheel, b.axle] },
  ];
}

/** Degrees; everything that is missing is 0. */
interface Pose {
  /** Metres for a figure of one metre. */
  y?: number;
  z?: number;
  spin?: number;
  lean?: number;
  bend?: number;
  /** 0.1 = ten percent taller and thinner. */
  stretch?: number;
  nod?: number;
  tilt?: number;
  look?: number;
  /** Arms: swing forward, lift to the side. */
  swingL?: number;
  swingR?: number;
  liftL?: number;
  liftR?: number;
  stepL?: number;
  stepR?: number;
  /** 1 = open, 0 = closed. */
  eyes?: number;
  roll?: number;
}

const RAD = Math.PI / 180;
/** Turn around y, then x, then z. */
function quat(x: number, y: number, z: number): Quat {
  const [a, b, c] = [(x * RAD) / 2, (y * RAD) / 2, (z * RAD) / 2];
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  return [
    cy * sx * cz + sy * cx * sz,
    sy * cx * cz - cy * sx * sz,
    cy * cx * sz - sy * sx * cz,
    cy * cx * cz + sy * sx * sz,
  ];
}
const swing = (t: number, times: number, phase = 0): number => Math.sin((t * times + phase) * Math.PI * 2);
/** 0 -> 1 -> 0 between two moments. */
const during = (t: number, from: number, to: number, soft = 0.12): number =>
  smooth(from, from + soft, t) * (1 - smooth(to - soft, to, t));
const blink = (t: number, ...at: number[]): number => (at.some((when) => t >= when && t < when + 0.05) ? 0.08 : 1);
const hop = (t: number): number => {
  const x = clamp(t, 0, 1);
  return 4 * x * (1 - x);
};

type Move = (t: number) => Pose;
interface Clip {
  seconds: number;
  /** Key frames per second. */
  rate: number;
  move: Move;
}

const STANDING: Record<string, Clip> = {
  idle: {
    seconds: 4,
    rate: 8,
    move: (t) => ({
      stretch: swing(t, 2) * 0.012,
      lean: swing(t, 1) * 1.2,
      tilt: swing(t, 1, 0.1) * 2.5,
      look: 9 * during(t, 0.2, 0.55) - 7 * during(t, 0.6, 0.9),
      liftL: 7 + swing(t, 2) * 2,
      liftR: 7 + swing(t, 2) * 2,
      swingR: 10,
      eyes: blink(t, 0.28, 0.66),
    }),
  },
  walk: {
    seconds: 0.72,
    rate: 16,
    move: (t) => ({
      y: Math.abs(swing(t, 1)) * 0.028,
      lean: swing(t, 1) * 3.2,
      bend: 5,
      look: swing(t, 1) * 3,
      nod: -3 + swing(t, 2) * 1.5,
      stepL: swing(t, 1) * 40,
      stepR: -swing(t, 1) * 40,
      swingL: -swing(t, 1) * 38,
      swingR: 14 + swing(t, 1) * 16,
      liftL: 9,
      liftR: 12,
    }),
  },
  happy: {
    seconds: 1.2,
    rate: 16,
    move: (t) => {
      const jump = hop((t * 2) % 1);
      return {
        y: jump * 0.13,
        stretch: jump * 0.05 - 0.05 * during((t * 2) % 1, 0, 0.2, 0.1),
        liftL: 128 + swing(t, 2) * 18,
        liftR: 96 + swing(t, 2) * 14,
        nod: -8,
        tilt: swing(t, 1) * 7,
        stepL: jump * 16,
        stepR: -jump * 14,
        eyes: 0.35,
      };
    },
  },
  wave: {
    seconds: 1.6,
    rate: 14,
    move: (t) => ({
      lean: 2,
      tilt: 6 + swing(t, 1) * 2,
      liftL: 142 + swing(t, 3) * 17,
      liftR: 8,
      swingR: 10,
      nod: -4,
      eyes: blink(t, 0.5),
    }),
  },
  talk: {
    seconds: 1.6,
    rate: 12,
    move: (t) => ({
      nod: swing(t, 2) * 5,
      tilt: swing(t, 1) * 5,
      swingL: 46 + swing(t, 2) * 16,
      liftL: 22,
      swingR: 12,
      liftR: 8,
      stretch: swing(t, 4) * 0.01,
      eyes: blink(t, 0.35),
    }),
  },
  trick: {
    seconds: 1.4,
    rate: 16,
    move: (t) => ({
      y: hop(clamp((t - 0.12) / 0.72, 0, 1)) * 0.2,
      spin: 360 * smooth(0.1, 0.84, t),
      liftL: 110 * during(t, 0.05, 1, 0.2),
      liftR: 90 * during(t, 0.05, 1, 0.2),
      stretch: 0.07 * during(t, 0.15, 0.7) - 0.09 * during(t, 0.8, 1, 0.08) - 0.07 * during(t, 0, 0.16, 0.06),
      eyes: 0.35,
    }),
  },
  misted: {
    seconds: 3,
    rate: 6,
    move: (t) => ({
      nod: 14 + swing(t, 1) * 2,
      tilt: swing(t, 1) * 2,
      swingL: 30,
      swingR: 30,
      liftL: 4,
      liftR: 4,
      stretch: -0.015 + swing(t, 1) * 0.008,
      eyes: blink(t, 0.6),
    }),
  },
  sleep: {
    seconds: 4,
    rate: 5,
    move: (t) => ({ ...SITTING, nod: 22 + swing(t, 1) * 3, tilt: 8, stretch: swing(t, 1) * 0.02, eyes: 0.06 }),
  },
  /** Beside the fire. */
  sit: {
    seconds: 4,
    rate: 8,
    move: (t) => ({
      ...SITTING,
      stretch: swing(t, 2) * 0.012,
      tilt: swing(t, 1) * 4,
      look: 14 * during(t, 0.1, 0.45) - 14 * during(t, 0.55, 0.9),
      swingL: 48 + swing(t, 1) * 4,
      swingR: 40,
      eyes: blink(t, 0.3, 0.72),
    }),
  },
};
const SITTING: Pose = { y: -1, stepL: -84, stepR: -80, swingL: 46, swingR: 40, liftL: 10, liftR: 10 };

/** The figure in the wheelchair is modelled sitting. */
const LEGS: Pose = { stepL: 0, stepR: 0 };
/** The same feelings on wheels: legs rest, arms push, a jump is a little wheelie. */
const ROLLING: Record<string, Clip> = Object.fromEntries(
  Object.entries(STANDING).map(([name, clip]): [string, Clip] => {
    const own: Partial<Record<string, Move>> = {
      walk: (t) => ({
        bend: 7 + swing(t, 1) * 5,
        nod: -4 + swing(t, 1) * 2,
        swingL: 8 + swing(t, 1) * 40,
        swingR: 8 + swing(t, 1) * 40,
        liftL: 16,
        liftR: 16,
        roll: t * 72,
      }),
      happy: (t) => ({ ...clip.move(t), y: hop((t * 2) % 1) * 0.05 }),
      trick: (t) => ({
        spin: 360 * smooth(0.05, 0.92, t),
        liftL: 120 * during(t, 0.05, 1, 0.2),
        liftR: 100 * during(t, 0.05, 1, 0.2),
        roll: 360 * smooth(0.05, 0.92, t),
        eyes: 0.35,
      }),
    };
    const move = own[name] ?? clip.move;
    return [
      name,
      { ...clip, move: (t) => ({ ...move(t), ...LEGS, ...(name === 'sleep' || name === 'sit' ? { y: 0 } : {}) }) },
    ];
  }),
);

/** Animations for a figure with this build. Node numbers are joint numbers plus one: the first node is the body itself. */
export function clipsOf(b: Build): GlbAnimation[] {
  const joints = skeletonOf(b);
  const rest = (joint: number): V3 => {
    const { parent, at } = joints[joint]!;
    const from = parent < 0 ? [0, 0, 0] : joints[parent]!.at;
    return [at[0] - from[0]!, at[1] - from[1]!, at[2] - from[2]!];
  };
  return Object.entries(b.wheels ? ROLLING : STANDING).map(([name, { seconds, rate, move }]) => {
    const count = Math.round(seconds * rate);
    const times = Float32Array.from({ length: count + 1 }, (_, i) => (i / count) * seconds);
    const poses = Array.from({ length: count + 1 }, (_, i) => move(i / count));
    const channel = (
      joint: number,
      path: 'rotation' | 'translation' | 'scale',
      of: (pose: Pose, i: number) => number[],
    ) => ({
      node: joint + 1,
      path,
      times,
      values: new Float32Array(poses.flatMap(of)),
      interpolation: 'LINEAR' as const,
    });
    const [body, root] = [rest(J.body), rest(J.root)];
    // sitting down: the hips come down to the seat
    const drop = (y: number): number => (y === -1 ? b.seat - b.hip : y);
    return {
      name,
      channels: [
        channel(J.root, 'rotation', (p) => quat(0, p.spin ?? 0, 0)),
        channel(J.root, 'translation', (p) => [root[0], root[1] + drop(p.y ?? 0), root[2]]),
        channel(J.body, 'rotation', (p) => quat(p.bend ?? 0, 0, p.lean ?? 0)),
        channel(J.body, 'translation', () => body),
        channel(J.body, 'scale', (p) => [1 - (p.stretch ?? 0) * 0.6, 1 + (p.stretch ?? 0), 1 - (p.stretch ?? 0) * 0.6]),
        channel(J.head, 'rotation', (p) => quat(p.nod ?? 0, p.look ?? 0, p.tilt ?? 0)),
        channel(J.armL, 'rotation', (p) => quat(-(p.swingL ?? 0), 0, p.liftL ?? 0)),
        channel(J.armR, 'rotation', (p) => quat(-(p.swingR ?? 0), 0, -(p.liftR ?? 0))),
        channel(J.legL, 'rotation', (p) => quat(p.stepL ?? 0, 0, 0)),
        channel(J.legR, 'rotation', (p) => quat(p.stepR ?? 0, 0, 0)),
        channel(J.eyes, 'scale', (p) => [1, p.eyes ?? 1, 1]),
        // the lantern always hangs down
        channel(J.lamp, 'rotation', (p) => quat(p.swingR ?? 0, 0, p.liftR ?? 0)),
        ...(b.wheels ? [channel(J.wheels, 'rotation', (p) => quat(p.roll ?? 0, 0, 0))] : []),
      ],
    };
  });
}
/** Seconds of every clip. */
export const CLIP_SECONDS: Record<string, number> = Object.fromEntries(
  Object.entries(STANDING).map(([name, clip]) => [name, clip.seconds]),
);
