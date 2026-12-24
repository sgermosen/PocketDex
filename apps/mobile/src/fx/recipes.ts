/**
 * How particles move. Every recipe is a formula of particle number and time: nothing is remembered between two frames,
 * so an effect costs the same after an hour and looks the same on every phone.
 */
import { spriteIndex } from './sprite-names.ts';

export interface Particle {
  x: number;
  y: number;
  /** Size in points. 0 = not visible. */
  size: number;
  /** Radians. */
  turn: number;
  /** 0-1 */
  alpha: number;
  /** Number of the picture on the sheet. */
  sprite: number;
}
export interface Stage {
  width: number;
  height: number;
  /** Where it starts. */
  x: number;
  y: number;
}
export interface Recipe {
  /** Particles on a good phone. Calm mode and small effects take fewer. */
  count: number;
  /** Seconds until the last one is gone. 0 = goes on until the effect is taken away. */
  seconds: number;
  move: (i: number, t: number, stage: Stage, out: Particle) => void;
}

/** 0-1, always the same for the same number. */
export function chance(i: number, salt: number): number {
  'worklet';
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const clamp = (v: number): number => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};
/** Quick start, soft landing. */
const ease = (v: number): number => {
  'worklet';
  const x = 1 - clamp(v);
  return 1 - x * x * x;
};

/** Numbers of the pictures. Of turning pieces the first one, three more follow it. */
const PICTURE = {
  card: spriteIndex('card-0'),
  round: spriteIndex('round-0'),
  button: spriteIndex('button'),
  streamer: spriteIndex('streamer'),
  heart: spriteIndex('heart'),
  spark: spriteIndex('spark'),
  dust: spriteIndex('dust'),
  puff: spriteIndex('puff'),
  ray: spriteIndex('ray'),
  ring: spriteIndex('ring'),
};

/** Two paper cannons from the lower corners, then everything sails down. */
const confetti: Recipe = {
  count: 72,
  seconds: 3.6,
  move: (i, t, stage, out) => {
    'worklet';
    const left = i % 2 === 0;
    const wait = chance(i, 1) * 0.22;
    const age = t - wait;
    const life = 2.5 + chance(i, 2) * 0.8;
    if (age <= 0 || age >= life) {
      out.size = 0;
      return;
    }
    const power = 0.62 + chance(i, 3) * 0.55;
    const aim = (left ? -1.05 : -2.09) + (chance(i, 4) - 0.5) * 0.62;
    const reach = ease(age / 0.75) * power;
    // falls after the shot like paper: slow, swinging
    const fall = Math.max(0, age - 0.42);
    const swing = Math.sin(age * (2.2 + chance(i, 5) * 1.6) + i) * 22;
    out.x = (left ? -12 : stage.width + 12) + Math.cos(aim) * reach * stage.width * 1.05 + swing * clamp(fall);
    out.y = stage.height * 0.9 + Math.sin(aim) * reach * stage.height * 0.92 + fall * fall * 46 + fall * 74;
    out.turn = (chance(i, 6) - 0.5) * 7 * age + i;
    out.size = 22 + chance(i, 7) * 13;
    out.alpha = clamp((life - age) / 0.4);
    const kind = i % 9;
    if (kind === 7) out.sprite = PICTURE.button;
    else if (kind === 8) out.sprite = PICTURE.streamer;
    else {
      const flip = Math.abs(((age * (2.4 + chance(i, 8) * 2.6) + chance(i, 9) * 2) % 2) - 1);
      out.sprite = (i % 3 === 0 ? PICTURE.round : PICTURE.card) + Math.min(3, Math.floor(flip * 4));
    }
  },
};

/** One warm bloom of light: a puff, a ring, slow beams and a few sparks. It opens once and never flickers. */
const lightBurst: Recipe = {
  count: 34,
  seconds: 1.7,
  move: (i, t, stage, out) => {
    'worklet';
    const big = Math.min(stage.width, stage.height);
    out.x = stage.x;
    out.y = stage.y;
    out.turn = 0;
    if (i === 0) {
      out.sprite = PICTURE.puff;
      out.size = big * (0.5 + ease(t / 0.5) * 1.05);
      out.alpha = 0.72 * clamp(t / 0.1) * clamp((1.25 - t) / 0.9);
    } else if (i === 1) {
      out.sprite = PICTURE.ring;
      out.size = big * 1.35 * ease(t / 0.85);
      out.alpha = 0.7 * clamp((0.85 - t) / 0.6);
    } else if (i < 16) {
      const beam = i - 2;
      const angle = (beam / 14) * Math.PI * 2 + t * 0.32 * (beam % 2 ? 1 : -1);
      const length = big * (0.42 + (beam % 3) * 0.1) * ease((t - 0.04) / 0.6);
      out.sprite = PICTURE.ray;
      out.size = length;
      // the beam stands on the centre
      out.x = stage.x + Math.sin(angle) * length * 0.46;
      out.y = stage.y - Math.cos(angle) * length * 0.46;
      out.turn = angle;
      out.alpha = 0.9 * clamp(t / 0.12) * clamp((1.45 - t) / 0.85);
    } else {
      const angle = chance(i, 1) * Math.PI * 2;
      const far = big * (0.18 + chance(i, 2) * 0.42) * ease(t / 0.9);
      out.sprite = i % 3 ? PICTURE.spark : PICTURE.dust;
      out.x = stage.x + Math.cos(angle) * far;
      out.y = stage.y + Math.sin(angle) * far + t * t * 18;
      out.size = (11 + chance(i, 3) * 17) * clamp((1.7 - t) / 0.7);
      out.turn = t * (chance(i, 4) - 0.5) * 3;
      out.alpha = clamp(t / 0.1);
    }
  },
};

/** Small lights that come and go all over the place. */
const sparkles: Recipe = {
  count: 26,
  seconds: 0,
  move: (i, t, stage, out) => {
    'worklet';
    const length = 1.5 + chance(i, 1) * 1.7;
    const clock = t / length + chance(i, 2);
    const round = Math.floor(clock);
    const now = clock - round;
    const glow = Math.sin(now * Math.PI);
    out.x = chance(i + round * 53, 3) * stage.width;
    out.y = chance(i + round * 31, 4) * stage.height - now * 14;
    out.size = (15 + chance(i, 5) * 22) * glow;
    out.turn = (now - 0.5) * 0.9;
    out.alpha = glow;
    out.sprite = i % 4 ? PICTURE.spark : PICTURE.dust;
  },
};

/** Hearts that rise from one place and sway like balloons. */
const hearts: Recipe = {
  count: 12,
  seconds: 2.85,
  move: (i, t, stage, out) => {
    'worklet';
    const age = t - i * 0.085;
    const life = 1.55 + chance(i, 1) * 0.35;
    if (age <= 0 || age >= life) {
      out.size = 0;
      return;
    }
    const way = age / life;
    out.x = stage.x + (chance(i, 2) - 0.5) * 150 * ease(way * 1.6) + Math.sin(age * 4.2 + i) * 9;
    out.y = stage.y - (120 + chance(i, 3) * 90) * (way * 0.55 + ease(way) * 0.45);
    out.size = (26 + chance(i, 4) * 20) * ease(age / 0.22) * (1 - 0.3 * way);
    out.turn = Math.sin(age * 3.4 + i * 2) * 0.24;
    out.alpha = clamp((1 - way) / 0.35);
    out.sprite = PICTURE.heart;
  },
};

/** Mist that is blown away: puffs drift apart and thin out. */
const mistPuffs: Recipe = {
  count: 16,
  seconds: 1.5,
  move: (i, t, stage, out) => {
    'worklet';
    const angle = (i / 16) * Math.PI * 2 + chance(i, 1);
    const far = 30 + ease(t / 1.4) * (70 + chance(i, 2) * 70);
    out.x = stage.x + Math.cos(angle) * far;
    out.y = stage.y + Math.sin(angle) * far * 0.7 - t * 22;
    out.size = 80 + t * 76 + chance(i, 3) * 40;
    out.turn = angle;
    out.alpha = 0.75 * clamp(t / 0.12) * clamp((1.5 - t) / 1.1);
    out.sprite = PICTURE.puff;
  },
};

export const RECIPES = { confetti, lightBurst, sparkles, hearts, mistPuffs } as const satisfies Record<string, Recipe>;
export type EffectName = keyof typeof RECIPES;
