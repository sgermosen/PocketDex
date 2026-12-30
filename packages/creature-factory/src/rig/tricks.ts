import { smooth } from '../geometry/math.ts';
import type { Character, Clip, FaceName } from './clips.ts';
import { arc, during, settle, track, wave } from './timing.ts';

/**
 * The signature tricks, body motion only: the app adds bubbles, stars and snow at the moments that the
 * motion points to. Every trick starts and ends in the resting pose.
 */
type Trick = (c: Character) => Clip;

const once = (frames: number, drive: Clip['drive'], face: Clip['face']): Clip => ({ frames, loop: false, drive, face });

/** Expressions by time: [until, face] pairs; the last one stays. */
const faces =
  (...list: [number, FaceName][]) =>
  (t: number): FaceName =>
    (list.find(([until]) => t < until) ?? list[list.length - 1])[1];

const spin: Trick = (c) =>
  once(
    48,
    (t) => ({
      spin: track(t, [
        [0, 0],
        [0.3, -30],
        [1.35, 725],
        [1.6, 720],
      ]),
      y: arc(t, 0.35, 1.25) * c.hop * 0.7,
      squash:
        track(t, [
          [0, 0],
          [0.28, -0.13],
          [0.55, 0.1],
          [1.1, 0.06],
          [1.32, -0.13],
          [1.6, 0],
        ]) +
        settle(t, 1.6) * 0.03,
      cheer: during(t, 0.3, 1.6, 0.25),
      lean: settle(t, 1.35, 1.6, 4) * 9,
    }),
    faces([0.3, 'open'], [2, 'happy']),
  );

const backflip: Trick = (c) =>
  once(
    44,
    (t) => ({
      squash:
        track(t, [
          [0, 0],
          [0.34, -0.22],
          [0.46, 0.17],
          [0.8, -0.05],
          [1.08, 0.1],
          [1.2, -0.21],
          [1.45, 0.03],
          [1.6, 0],
        ]) +
        settle(t, 1.5) * 0.02,
      nod: track(t, [
        [0, 0],
        [0.32, 14],
        [0.5, -12],
        [1.1, 0],
        [1.22, 9],
        [1.5, 0],
      ]),
      y: arc(t, 0.4, 1.14) * Math.max(0.75, c.hop * 2.2),
      flip: -360 * smooth(0.44, 1.08, t),
      cheer: during(t, 0.36, 1.7, 0.2),
    }),
    faces([0.36, 'open'], [1.12, 'wow'], [2, 'happy']),
  );

const blow: Trick = () =>
  once(
    52,
    (t) => {
      const puffs = [0.8, 1.15, 1.5].reduce((sum, from) => sum + during(t, from, from + 0.26, 0.1), 0);
      return {
        squash:
          track(t, [
            [0, 0],
            [0.6, 0.09],
            [0.85, -0.02],
            [1.8, -0.03],
            [2.1, 0],
          ]) -
          puffs * 0.03,
        nod:
          track(t, [
            [0, 0],
            [0.6, -12],
            [0.85, 7],
            [1.75, 6],
            [2.1, 0],
          ]) +
          puffs * 4,
        turn: track(t, [
          [0.7, 0],
          [0.9, -14],
          [1.7, 16],
          [2.05, 0],
        ]),
        cheer: during(t, 0.15, 0.75, 0.3) * 0.35,
      };
    },
    faces([0.75, 'open'], [1.78, 'wow'], [3, 'happy']),
  );

const hearts: Trick = (c) =>
  once(
    48,
    (t) => {
      const on = during(t, 0, 2, 0.3);
      return {
        lean: wave(t, 1) * 10 * on,
        y: Math.abs(wave(t, 1)) * c.hop * 0.28 * on,
        squash: wave(t, 2, 0.25) * 0.045 * on,
        nod: track(t, [
          [0, 0],
          [1.2, -5],
          [1.5, 9],
          [1.9, 0],
        ]),
        cheer: on * 0.75,
      };
    },
    () => 'happy',
  );

const fireworks: Trick = (c) =>
  once(
    56,
    (t) => {
      const jump = (from: number, size: number) => arc(t, from, from + 0.5) * c.hop * size;
      return {
        y: jump(0.45, 1.3) + jump(1.25, 1.9),
        squash: track(t, [
          [0, 0],
          [0.38, -0.17],
          [0.52, 0.14],
          [0.9, 0.04],
          [1.12, -0.22],
          [1.32, 0.17],
          [1.7, 0.05],
          [1.86, -0.18],
          [2.15, 0],
        ]),
        nod: -9 * during(t, 0.4, 2, 0.25),
        cheer: during(t, 0.4, 0.98, 0.12) + during(t, 1.2, 2.15, 0.15),
      };
    },
    faces([0.4, 'open'], [1.2, 'wow'], [3, 'happy']),
  );

const snowfall: Trick = () =>
  once(
    60,
    (t) => {
      const on = during(t, 0.1, 2.45, 0.5);
      return {
        nod: -15 * on,
        cheer: on * 0.9,
        lean: wave(t, 0.5) * 6 * on,
        turn: wave(t, 0.4) * 16 * on,
        squash: 0.045 * on + wave(t, 1) * 0.012,
      };
    },
    faces([0.3, 'open'], [1.1, 'wow'], [3, 'happy']),
  );

const petals: Trick = (c) =>
  once(
    56,
    (t) => ({
      spin: 360 * smooth(0.25, 1.9, t),
      lean: during(t, 0.2, 2, 0.4) * 8,
      y: during(t, 0.3, 1.9, 0.5) * c.hop * 0.25,
      squash: during(t, 0.2, 2, 0.4) * 0.05 + settle(t, 1.95) * 0.03,
      cheer: during(t, 0.1, 2.2, 0.45) * 0.85,
      nod: -6 * during(t, 0.2, 2, 0.4),
    }),
    () => 'happy',
  );

const confetti: Trick = (c) =>
  once(
    48,
    (t) => ({
      y: arc(t, 0.5, 1.05) * c.hop * 1.3,
      squash:
        track(t, [
          [0, 0],
          [0.42, -0.24],
          [0.58, 0.17],
          [0.95, 0.02],
          [1.1, -0.16],
          [1.3, 0],
        ]) +
        settle(t, 1.25) * 0.03,
      lean: wave(t, 3) * 8 * during(t, 1.1, 1.85, 0.2),
      nod: track(t, [
        [0, 0],
        [0.4, 13],
        [0.6, -13],
        [1.2, 0],
      ]),
      cheer: smooth(0.42, 0.6, t) * (1 - smooth(1.7, 1.95, t)),
    }),
    faces([0.46, 'asleep'], [2, 'happy']),
  );

const notes: Trick = () =>
  once(
    60,
    (t) => {
      const on = during(t, 0, 2.5, 0.25);
      return {
        lean: wave(t, 0.8) * 9 * on,
        nod: (-6 + wave(t, 1.6) * 4) * on,
        squash: wave(t, 1.6, 0.2) * 0.04 * on,
        cheer: on * (0.35 + 0.25 * wave(t, 0.8)),
        turn: wave(t, 0.4) * 10 * on,
      };
    },
    (t) =>
      t > 2.3 ? 'happy' : [0.2, 0.52, 0.84, 1.3, 1.64, 1.95].some((a) => t >= a && t < a + 0.2) ? 'talk' : 'happy',
  );

const stars: Trick = (c) =>
  once(
    50,
    (t) => {
      const up = during(t, 0.3, 1.8, 0.35);
      return {
        squash: track(t, [
          [0, 0],
          [0.28, -0.1],
          [0.7, 0.12],
          [1.5, 0.12],
          [1.8, -0.07],
          [2.05, 0],
        ]),
        y: up * c.hop * 0.16,
        nod: -13 * up,
        lean: wave(t, 2) * 3 * up,
        cheer: up,
        spin: 0,
      };
    },
    faces([0.35, 'open'], [1.2, 'wow'], [3, 'happy']),
  );

const puff: Trick = () =>
  once(
    48,
    (t) => ({
      size:
        track(t, [
          [0, 1],
          [0.3, 1.04],
          [0.45, 1.02],
          [0.95, 1.15],
          [1.12, 0.96],
          [1.4, 1],
        ]) +
        settle(t, 1.35) * 0.02,
      squash: track(t, [
        [0, 0],
        [0.95, 0.09],
        [1.08, -0.2],
        [1.3, 0.05],
        [1.55, 0],
      ]),
      nod: track(t, [
        [0, 0],
        [0.9, -11],
        [1.08, 12],
        [1.5, 0],
      ]),
      cheer: during(t, 0.4, 1.9, 0.4) * 0.8,
    }),
    faces([0.95, 'wow'], [1.25, 'blink'], [3, 'happy']),
  );

const split: Trick = () =>
  once(
    48,
    (t) => {
      const x = track(t, [
        [0.2, 0],
        [0.4, -0.3],
        [0.62, -0.3],
        [0.84, 0.3],
        [1.06, 0.3],
        [1.28, -0.12],
        [1.5, 0],
      ]);
      const slide = track(t, [
        [0.2, 0],
        [0.3, 1],
        [0.42, 0],
        [0.62, 0],
        [0.73, -1],
        [0.86, 0],
        [1.06, 0],
        [1.17, 1],
        [1.3, 0],
      ]);
      return {
        x,
        lean: slide * 16,
        squash: -Math.abs(slide) * 0.08 + settle(t, 1.45) * 0.03,
        y: Math.abs(slide) * 0.05,
        cheer: during(t, 0.2, 1.7, 0.25) * 0.6,
      };
    },
    faces([0.2, 'open'], [2, 'happy']),
  );

const grow: Trick = () =>
  once(
    56,
    (t) => ({
      size: track(t, [
        [0, 1],
        [0.25, 0.94],
        [0.55, 1.2],
        [0.68, 1.15],
        [0.98, 1.42],
        [1.12, 1.36],
        [1.7, 1.36],
        [1.98, 0.97],
        [2.2, 1],
      ]),
      squash:
        track(t, [
          [0, 0],
          [0.25, -0.1],
          [0.5, 0.06],
          [1, 0.05],
          [1.7, 0.02],
          [1.95, -0.09],
          [2.2, 0],
        ]) +
        settle(t, 0.98) * 0.03,
      nod: -7 * during(t, 0.5, 1.9, 0.3),
      cheer: during(t, 0.6, 1.9, 0.3),
    }),
    faces([0.5, 'wow'], [3, 'happy']),
  );

const shrink: Trick = () =>
  once(
    56,
    (t) => ({
      size: track(t, [
        [0, 1],
        [0.22, 1.05],
        [0.62, 0.55],
        [1.45, 0.55],
        [1.7, 1.12],
        [1.95, 1],
      ]),
      squash:
        track(t, [
          [0.2, 0.05],
          [0.6, -0.16],
          [0.9, -0.08],
          [1.45, -0.12],
          [1.68, 0.12],
          [1.95, 0],
        ]) *
          smooth(0, 0.2, t) +
        settle(t, 1.9) * 0.03,
      nod: track(t, [
        [0.2, 0],
        [0.65, 16],
        [1, 2],
        [1.4, 10],
        [1.7, -8],
        [2, 0],
      ]),
      turn: track(t, [
        [0.75, 0],
        [0.95, 20],
        [1.2, -20],
        [1.4, 0],
      ]),
      droop: during(t, 0.35, 1.5, 0.25),
      cheer: during(t, 1.5, 2.2, 0.2),
    }),
    faces([0.62, 'blink'], [1.5, 'open'], [3, 'happy']),
  );

const rainbow: Trick = (c) =>
  once(
    54,
    (t) => ({
      x: track(t, [
        [0, 0],
        [0.45, -0.24],
        [1.5, 0.24],
        [2.05, 0],
      ]),
      y: arc(t, 0.5, 1.5) * c.hop * 1.5,
      lean: track(t, [
        [0, 0],
        [0.45, 13],
        [1, 0],
        [1.5, -13],
        [2.05, 0],
      ]),
      squash: track(t, [
        [0, 0],
        [0.42, -0.14],
        [0.62, 0.1],
        [1.35, 0.06],
        [1.56, -0.14],
        [1.9, 0],
      ]),
      cheer: during(t, 0.4, 1.9, 0.25),
    }),
    () => 'happy',
  );

const float: Trick = () =>
  once(
    64,
    (t) => {
      const up = during(t, 0.35, 2.5, 0.75);
      return {
        y: up * 0.42 + wave(t, 0.9) * 0.03 * up,
        squash: track(t, [
          [0, 0],
          [0.32, -0.1],
          [0.7, 0.07],
          [2, 0.03],
          [2.45, -0.07],
          [2.66, 0],
        ]),
        lean: wave(t, 0.5) * 7 * up,
        turn: wave(t, 0.4) * 14 * up,
        nod: -6 * up,
        cheer: up * 0.75,
      };
    },
    faces([0.4, 'open'], [1, 'wow'], [3, 'happy']),
  );

const dance: Trick = (c) =>
  once(
    60,
    (t) => {
      // left, right, left, turn
      const step = during(t, 0, 1.6, 0.15);
      return {
        x: wave(t, 1.25) * 0.07 * step,
        lean: wave(t, 1.25) * 11 * step,
        y: Math.abs(wave(t, 1.25)) * c.hop * 0.3 * step + arc(t, 1.6, 2.1) * c.hop * 0.9,
        squash:
          wave(t, 2.5, 0.25) * 0.05 * step +
          track(t, [
            [1.5, 0],
            [1.62, -0.12],
            [1.8, 0.1],
            [2.12, -0.12],
            [2.35, 0],
          ]),
        turn: wave(t, 0.625) * 16 * step,
        spin: 360 * smooth(1.62, 2.12, t),
        cheer: during(t, 0, 2.45, 0.25) * (0.7 + 0.3 * wave(t, 1.25)),
        stepLeft: Math.max(0, wave(t, 1.25)) * 0.09 * step,
        stepRight: Math.max(0, -wave(t, 1.25)) * 0.09 * step,
      };
    },
    () => 'happy',
  );

const wink: Trick = () =>
  once(
    44,
    (t) => {
      const on = during(t, 0.15, 1.55, 0.25);
      return {
        lean: -12 * on,
        turn: -14 * on,
        nod: track(t, [
          [0, 0],
          [0.35, -5],
          [0.62, 8],
          [0.95, 2],
          [1.6, 0],
        ]),
        squash: track(t, [
          [0, 0],
          [0.3, 0.05],
          [0.6, -0.05],
          [0.85, 0.01],
          [1.6, 0],
        ]),
        cheer: on * 0.45,
      };
    },
    faces([0.52, 'open'], [1.15, 'wink'], [2, 'happy']),
  );

const sneeze: Trick = () =>
  once(
    52,
    (t) => ({
      nod: track(t, [
        [0, 0],
        [0.3, -9],
        [0.5, -4],
        [0.85, -17],
        [1.05, -19],
        [1.16, 27],
        [1.45, 6],
        [1.85, 0],
      ]),
      squash:
        track(t, [
          [0, 0],
          [0.3, 0.05],
          [0.5, 0.02],
          [1.02, 0.12],
          [1.16, -0.2],
          [1.4, 0.02],
          [1.7, 0],
        ]) +
        settle(t, 1.4) * 0.02,
      z: track(t, [
        [1.05, 0],
        [1.2, -0.12],
        [1.7, 0],
      ]),
      y: arc(t, 1.1, 1.36) * 0.09,
      cheer: during(t, 1.08, 1.6, 0.12) * 0.6,
    }),
    faces([0.35, 'open'], [0.55, 'blink'], [1.02, 'wow'], [1.5, 'blink'], [1.8, 'wow'], [3, 'happy']),
  );

const juggle: Trick = () =>
  once(
    56,
    (t) => {
      const on = during(t, 0.1, 2.2, 0.25);
      return {
        nod: -11 * on + wave(t, 2.5) * 2 * on,
        lean: wave(t, 1.25) * 6 * on,
        turn: wave(t, 1.25) * 10 * on,
        cheer: on * (0.4 + 0.35 * wave(t, 2.5)),
        squash: wave(t, 2.5, 0.25) * 0.035 * on,
        x: wave(t, 1.25) * 0.05 * on,
      };
    },
    faces([0.2, 'open'], [1.3, 'wow'], [3, 'happy']),
  );

const peekaboo: Trick = (c) =>
  once(
    52,
    (t) => ({
      squash:
        track(t, [
          [0, 0],
          [0.35, -0.27],
          [1.05, -0.27],
          [1.18, 0.18],
          [1.45, 0.02],
          [1.6, -0.12],
          [1.85, 0],
        ]) +
        settle(t, 1.8) * 0.02,
      nod: track(t, [
        [0, 0],
        [0.35, 20],
        [1.02, 20],
        [1.2, -10],
        [1.8, 0],
      ]),
      turn: track(t, [
        [0.4, 0],
        [0.6, 14],
        [0.85, -14],
        [1.02, 0],
      ]),
      y: arc(t, 1.1, 1.55) * c.hop * 1.2,
      droop: during(t, 0.1, 1.08, 0.2),
      cheer: smooth(1.08, 1.22, t) * (1 - smooth(1.8, 2.1, t)),
    }),
    faces([0.2, 'open'], [1.05, 'blink'], [1.4, 'wow'], [3, 'happy']),
  );

const glow: Trick = () =>
  once(
    56,
    (t) => {
      const on = during(t, 0.1, 2.25, 0.5);
      return {
        size: 1 + on * 0.05 + Math.max(0, wave(t, 1.2, -0.1)) * 0.035 * on,
        squash: on * 0.05,
        nod: -10 * on,
        cheer: on * 0.6,
        lean: wave(t, 0.5) * 3 * on,
      };
    },
    faces([0.5, 'asleep'], [3, 'happy']),
  );

const splash: Trick = (c) =>
  once(
    52,
    (t) => ({
      y: arc(t, 0.35, 0.95) * c.hop * 1.9,
      squash:
        track(t, [
          [0, 0],
          [0.3, -0.17],
          [0.45, 0.14],
          [0.85, 0.08],
          [1, -0.3],
          [1.3, 0.05],
          [1.55, 0],
        ]) +
        settle(t, 1.25, 3.4, 4) * 0.05,
      nod: track(t, [
        [0.3, 0],
        [0.6, -10],
        [0.98, 10],
        [1.5, 0],
      ]),
      cheer: during(t, 0.36, 1.9, 0.2),
      lean: wave(t, 3) * 5 * during(t, 1.1, 1.8, 0.2),
    }),
    faces([0.4, 'open'], [0.96, 'wow'], [1.15, 'blink'], [3, 'happy']),
  );

const sparks: Trick = (c) =>
  once(
    54,
    (t) => {
      const charge = smooth(0.1, 1.05, t) * (1 - smooth(1.08, 1.16, t));
      return {
        x: wave(t, 6) * 0.014 * charge,
        lean: wave(t, 6, 0.1) * 1.4 * charge,
        squash:
          track(t, [
            [0, 0],
            [1.05, -0.17],
            [1.2, 0.16],
            [1.55, 0.03],
            [1.72, -0.14],
            [1.95, 0],
          ]) +
          settle(t, 1.9) * 0.02,
        y: arc(t, 1.12, 1.68) * c.hop * 1.6,
        spin: 360 * smooth(1.12, 1.66, t),
        cheer: smooth(1.08, 1.2, t) * (1 - smooth(1.85, 2.1, t)),
        droop: charge * 0.5,
      };
    },
    faces([0.25, 'open'], [1.12, 'blink'], [3, 'happy']),
  );

export const TRICK_CLIPS: Record<string, Trick> = {
  spin,
  backflip,
  bubbles: blow,
  hearts,
  fireworks,
  snowfall,
  petals,
  confetti,
  notes,
  stars,
  puff,
  split,
  grow,
  shrink,
  rainbow,
  float,
  dance,
  wink,
  sneeze,
  juggle,
  peekaboo,
  glow,
  splash,
  sparks,
};
