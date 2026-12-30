import type { Expression } from '../bake/face.ts';
import { clamp, smooth, TAU } from '../geometry/math.ts';
import type { Drive } from './motion.ts';
import { arc, during, hop, settle, track, wave } from './timing.ts';
import { TRICK_CLIPS } from './tricks.ts';

export type FaceName = Expression;

export interface Clip {
  /** Length in frames of 1/24 second. */
  frames: number;
  loop: boolean;
  drive(t: number): Partial<Drive>;
  face(t: number): FaceName;
}

export const CLIP_NAMES = ['idle', 'happy', 'misted', 'trick', 'walk', 'sleep', 'talk', 'wave'] as const;
export type ClipName = (typeof CLIP_NAMES)[number];

export interface Character {
  mood: string;
  trick: string;
  /** Height of a hop. */
  hop: number;
  breath: number;
  sway: number;
  float: number;
  /** Side of each arm that greets, -1 is the left of the viewer. */
  arms: readonly number[];
  hasFeet: boolean;
}

/** Whoever hovers at this height swings by so much of it, up and down. */
const SWING = 0.4;

const blinks =
  (...times: number[]) =>
  (t: number): FaceName =>
    times.some((from) => t >= from && t < from + 0.13) ? 'blink' : 'open';

function idle(c: Character): Clip {
  const T = 5;
  return {
    frames: 120,
    loop: true,
    drive: (t) => ({
      squash: wave(t, 2 / T) * 0.014 * c.breath,
      lean: wave(t, 1 / T) * 1.8 * c.sway,
      nod: wave(t, 1 / T, 0.2) * 1.4 * c.sway - wave(t, 2 / T, 0.1) * 0.6 * c.sway,
      turn:
        track(t, [
          [0, 0],
          [1.1, 0],
          [1.7, 7],
          [2.6, 7],
          [3.2, -5],
          [4, -5],
          [4.7, 0],
        ]) * c.sway,
      y: wave(t, 1 / T) * c.float * SWING,
    }),
    face: blinks(1.25, 3.05, 3.3),
  };
}

function happy(c: Character): Clip {
  const T = 5 / 6;
  return {
    frames: 40,
    loop: true,
    drive(t) {
      const k = Math.floor(t / T);
      const h = hop((t % T) / T);
      const swing = Math.sin(h.air * Math.PI);
      return {
        y: h.y * c.hop,
        squash: h.squash,
        lean: swing * (k % 2 ? 7 : -7),
        nod: -swing * 5,
        cheer: during(t, 0, 2 * T, 0.16) * (0.85 + 0.15 * wave(t, 2.4)),
      };
    },
    face: () => 'happy',
  };
}

/** The tangled feeling: heavy, a little sad, but never frightening. */
const MOODS: Record<string, (c: Character) => Clip> = {
  grumpy: () => ({
    frames: 96,
    loop: true,
    drive(t) {
      // four stomps, then a shaken head
      const beat = t / 0.5;
      const p = beat % 1;
      const stomping = t < 2;
      const up = stomping ? arc(p, 0.1, 0.62) : 0;
      const side = Math.floor(beat) % 2 ? 1 : -1;
      return {
        y: up * 0.05,
        squash: stomping ? -0.09 * during(p, 0.55, 1, 0.2) : -0.03 * during(t, 2, 4, 0.4),
        lean: stomping ? side * up * 6 : 0,
        stepLeft: side < 0 ? up * 0.09 : 0,
        stepRight: side > 0 ? up * 0.09 : 0,
        nod: 6 * during(t, 0, 4, 0.3),
        turn: t > 2.2 ? 20 * Math.sin((t - 2.2) * TAU * 1.25) * during(t, 2.2, 3.8, 0.3) : 0,
        droop: 0.7,
        energy: 0.4,
      };
    },
    face: () => 'grumpy',
  }),
  gloomy: () => ({
    frames: 96,
    loop: true,
    drive: (t) => ({
      // one long sigh
      squash: track(t, [
        [0, -0.04],
        [1.3, 0.05],
        [2.2, -0.08],
        [4, -0.04],
      ]),
      nod: track(t, [
        [0, 9],
        [1.3, 1],
        [2.2, 15],
        [3.2, 13],
        [4, 9],
      ]),
      lean: wave(t, 0.25) * 2.4,
      droop: 1,
      energy: 0.3,
    }),
    face: (t) => (t > 1.5 && t < 2.1 ? 'asleep' : 'sad'),
  }),
  shy: () => ({
    frames: 96,
    loop: true,
    drive: (t) => ({
      // turns away, peeks, turns away again
      turn: track(t, [
        [0, 34],
        [1.5, 34],
        [1.9, -6],
        [2.5, -4],
        [2.8, 38],
        [4, 34],
      ]),
      nod: track(t, [
        [0, 10],
        [1.5, 12],
        [1.9, 4],
        [2.5, 4],
        [2.8, 14],
        [4, 10],
      ]),
      lean: 5 + wave(t, 0.25) * 1.5,
      squash: -0.05 + wave(t, 0.5) * 0.012,
      droop: 0.6,
      energy: 0.5,
    }),
    face: (t) => (t > 2.72 && t < 2.95 ? 'blink' : 'sad'),
  }),
  scared: () => ({
    frames: 96,
    loop: true,
    drive(t) {
      const shiver = during(t, 0, 1.5, 0.2) + during(t, 1.8, 3.8, 0.2);
      return {
        x: wave(t, 6) * 0.011 * shiver,
        lean: wave(t, 6, 0.1) * 0.9 * shiver,
        squash: -0.07 + wave(t, 0.5) * 0.012,
        nod: 5,
        turn: track(t, [
          [0, 0],
          [0.3, -16],
          [1.4, -16],
          [1.65, 18],
          [3.2, 18],
          [3.7, 0],
        ]),
        droop: 0.5,
        energy: 0.5,
      };
    },
    face: (t) => (t > 1.42 && t < 1.6 ? 'blink' : 'wow'),
  }),
  silly: () => ({
    frames: 96,
    loop: true,
    drive: (t) => ({
      // rolls around like a jelly on a plate
      lean: wave(t, 0.75) * 13,
      nod: wave(t, 0.75, 0.25) * 9,
      turn: wave(t, 0.25) * 12,
      squash: wave(t, 1.5) * 0.05,
      cheer: 0.25 + 0.2 * wave(t, 0.75),
      droop: 0.3,
    }),
    face: (t) => (t % 2 < 1 ? 'wow' : 'grumpy'),
  }),
  jumpy: (c) => ({
    frames: 96,
    loop: true,
    drive(t) {
      // nervous little hops, never where one expects them
      const hops: [number, number, number][] = [
        [0.1, 0.42, 0.35],
        [0.55, 0.42, 0.3],
        [1.5, 0.65, 0.85],
        [2.55, 0.4, 0.3],
        [3, 0.55, 0.55],
      ];
      let y = 0;
      let squash = 0;
      let lean = 0;
      hops.forEach(([from, length, size], i) => {
        const h = hop((t - from) / length);
        y += h.y * c.hop * size;
        squash += h.squash * (0.4 + size * 0.6);
        lean += Math.sin(h.air * Math.PI) * (i % 2 ? 6 : -6);
      });
      return { y, squash: squash - 0.02, lean, nod: 3, turn: wave(t, 0.5) * 9, droop: 0.3, energy: 1.2 };
    },
    face: (t) => (t > 2.2 && t < 2.5 ? 'sad' : 'wow'),
  }),
  curious: () => ({
    frames: 96,
    loop: true,
    drive: (t) => ({
      lean: track(t, [
        [0, 0],
        [0.45, 16],
        [1.7, 16],
        [2.2, -15],
        [3.4, -15],
        [4, 0],
      ]),
      nod: track(t, [
        [0, 4],
        [0.6, 9],
        [1.6, 5],
        [2.4, 10],
        [3.3, 6],
        [4, 4],
      ]),
      turn: track(t, [
        [0, 0],
        [0.5, 9],
        [1.7, 9],
        [2.2, -9],
        [3.4, -9],
        [4, 0],
      ]),
      squash: 0.015 + wave(t, 0.5) * 0.014,
      droop: 0.4,
      energy: 0.7,
    }),
    face: (t) => (t > 1.8 && t < 1.95 ? 'blink' : t < 0.4 || t > 3.5 ? 'sad' : 'open'),
  }),
  sleepy: () => ({
    frames: 96,
    loop: true,
    drive: (t) => ({
      // the head sinks, wakes with a start and sinks again
      nod: track(t, [
        [0, 6],
        [2.3, 26],
        [2.45, -4],
        [2.75, 5],
        [4, 6],
      ]),
      lean: track(t, [
        [0, 2],
        [2.3, 10],
        [2.5, -2],
        [4, 2],
      ]),
      squash: track(t, [
        [0, -0.03],
        [2.3, -0.08],
        [2.45, 0.05],
        [2.8, -0.02],
        [4, -0.03],
      ]),
      droop: 0.8,
      energy: 0.3,
    }),
    face: (t) => (t > 2.32 && t < 2.8 ? 'wow' : t < 0.5 || t > 3.4 ? 'sad' : 'asleep'),
  }),
};

function walk(c: Character): Clip {
  const T = 1;
  if (c.float) {
    return {
      frames: 24,
      loop: true,
      drive: (t) => ({
        y: wave(t, 1 / T) * 0.04,
        nod: 7,
        lean: wave(t, 1 / T, 0.1) * 3,
        squash: wave(t, 2 / T) * 0.02,
      }),
      face: () => 'open',
    };
  }
  return {
    frames: 24,
    loop: true,
    drive(t) {
      const s = wave(t, 1 / T);
      const bounce = Math.abs(s);
      return {
        lean: s * (c.hasFeet ? 6 : 9),
        x: s * 0.025,
        y: bounce * (c.hasFeet ? 0.035 : 0.06),
        squash: (bounce - 0.55) * 0.07,
        nod: 3 + wave(t, 2 / T, 0.2) * 2,
        turn: wave(t, 1 / T, 0.25) * 5,
        stepLeft: Math.max(0, s) * 0.11,
        stepRight: Math.max(0, -s) * 0.11,
        cheer: 0.1 + 0.08 * s,
        energy: 1.3,
      };
    },
    face: () => 'open',
  };
}

const sleep = (c: Character): Clip => ({
  frames: 120,
  loop: true,
  drive: (t) => ({
    squash: -0.055 + wave(t, 0.2) * 0.032,
    nod: 13 - wave(t, 0.2) * 3,
    lean: 6 + wave(t, 0.2, 0.1) * 1.2,
    y: wave(t, 0.2) * c.float * SWING * 0.6,
    droop: 0.75,
    energy: 0.25,
  }),
  face: () => 'asleep',
});

const talk = (c: Character): Clip => ({
  frames: 48,
  loop: true,
  drive: (t) => ({
    nod: wave(t, 1.5) * 2.6 - wave(t, 0.5) * 2,
    lean: wave(t, 0.5) * 4 * c.sway,
    turn: wave(t, 0.5, 0.3) * 5,
    squash: wave(t, 1.5, 0.25) * 0.018,
    cheer: 0.22 * Math.max(0, wave(t, 0.5, 0.1)),
  }),
  // syllables of different length, with a breath at the end
  face: (t) => ([0.1, 0.34, 0.58, 0.98, 1.22, 1.46].some((from) => t >= from && t < from + 0.14) ? 'talk' : 'open'),
});

const greet = (c: Character): Clip => ({
  frames: 48,
  loop: false,
  drive(t) {
    const up = during(t, 0.05, 1.95, 0.3);
    const beat = wave(t, 2.5) * during(t, 0.35, 1.65, 0.2);
    if (c.arms.length) {
      // leans away from its raised hand, so that the hand has room beside the face
      const side = Math.sign(c.arms.reduce((sum, arm) => sum + arm));
      return { hand: up, beat: -beat, lean: side * (up * 5 - beat * 1.5), nod: up * -3, squash: up * 0.02 };
    }
    const h = hop(clamp((t - 0.1) / 0.75));
    return {
      y: h.y * c.hop * 0.5,
      squash: h.squash * 0.8,
      lean: beat * 11,
      cheer: up * 0.7,
      nod: up * -4,
      energy: 1 + up,
    };
  },
  face: (t) => (t > 0.15 && t < 1.8 ? 'happy' : 'open'),
});

const fallbackTrick = (c: Character): Clip => ({
  frames: 40,
  loop: false,
  drive(t) {
    const h = hop(t / 1.2);
    return {
      y: h.y * c.hop,
      squash: h.squash + settle(t, 1.2) * 0.03,
      cheer: smooth(0, 0.2, t) * (1 - smooth(1.2, 1.5, t)),
    };
  },
  face: () => 'happy',
});

/** All clips of one creature. */
export function clipsFor(c: Character): Record<ClipName, Clip> {
  return {
    idle: idle(c),
    happy: happy(c),
    misted: (MOODS[c.mood] ?? MOODS.gloomy)(c),
    trick: (TRICK_CLIPS[c.trick] ?? fallbackTrick)(c),
    walk: walk(c),
    sleep: sleep(c),
    talk: talk(c),
    wave: greet(c),
  };
}
