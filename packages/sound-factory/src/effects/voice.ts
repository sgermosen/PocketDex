/**
 * What creatures say: one gesture per mood, three takes each. The app shifts the playback rate per species (0.75 for a
 * giant, 1.4 for something that fits into a teacup).
 */

import type { Mono } from '../dsp/basics.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect } from './kit.ts';
import type { Syllable, Voice } from './throat.ts';
import { speak } from './throat.ts';

/** A creature as big as a teapot. */
export const TEAPOT: Voice = { midi: 62, small: 1.38, breath: 0.16, bright: 0.65 };

const GRUMPY: Voice = { midi: 53, small: 1.25, breath: 0.12, growl: 0.6, bright: 0.6, sway: 0 };
const GLOOMY: Voice = { midi: 58, small: 1.32, breath: 0.25, bright: 0.45, sway: 0.3 };
const SHY: Voice = { midi: 66, small: 1.45, breath: 0.6, bright: 0.45, sway: 0.1 };
const SCARED: Voice = { midi: 65, small: 1.45, breath: 0.3, bright: 0.6, shiver: 0.45, sway: 0 };
const SILLY: Voice = { midi: 62, small: 1.4, breath: 0.15, bright: 0.75, sway: 0.1 };
const JUMPY: Voice = { midi: 64, small: 1.42, breath: 0.16, bright: 0.75, sway: 0 };
const CURIOUS: Voice = { midi: 61, small: 1.36, breath: 0.16, bright: 0.65, sway: 0.1 };
const SLEEPY: Voice = { midi: 56, small: 1.3, breath: 0.5, bright: 0.4, sway: 0.1 };
export const HAPPY: Voice = { midi: 64, small: 1.42, breath: 0.12, bright: 0.75, sway: 0.2 };
/** More air than voice: that is what turns "ha ha" into a giggle. */
export const GIGGLING: Voice = { midi: 63, small: 1.34, breath: 0.5, bright: 1, sway: 0 };

const say = (say: string, seconds: number, tune: number[], force = 0.7, rest = 0): Syllable => ({
  say,
  seconds,
  tune,
  force,
  rest,
});

export const giggle = (times: number, top = 6): Syllable[] =>
  Array.from({ length: times }, (_, i) =>
    say('h:eh', 0.1, [top + 1 - i * 0.8, top - i * 0.8, top - 4 - i * 0.8], 0.9 - i * 0.08, 0.08),
  );

/** Three takes per mood. */
export const PHRASES: Record<(typeof SOUND_GROUPS)['voice'][number], { voice: Voice; takes: Syllable[][] }> = {
  'voice-grumpy': {
    voice: GRUMPY,
    takes: [
      [say('h:oh-mm', 0.32, [2, 3, -2], 0.85, 0.05), say('m:oh-mm', 0.3, [0, -4], 0.6)],
      [
        say('b:oo-oh-oo', 0.24, [1, 2, 0], 0.75, 0.03),
        say('b:oo-oh-oo', 0.2, [0, 1, -1], 0.7, 0.03),
        say('m:eh-mm', 0.42, [3, 0, -5], 0.8),
      ],
      [say('mm-oh-mm', 0.6, [-1, 2, 0, -3], 0.75, 0.04), say('h:oh', 0.16, [-2, -5], 0.6)],
    ],
  },
  'voice-gloomy': {
    voice: GLOOMY,
    takes: [
      [say('oo-oh-oo', 0.85, [3, 4, 1, -3], 0.62)],
      [say('m:oh-oo-mm', 0.55, [2, 0, -2], 0.6, 0.08), say('oo-mm', 0.5, [-1, -4], 0.45)],
      [say('h:ah-oh-mm', 0.95, [4, 3, 0, -4], 0.6)],
    ],
  },
  'voice-shy': {
    voice: SHY,
    takes: [
      [say('m:eh', 0.15, [0, 2], 0.5, 0.12), say('m:oo-oh', 0.28, [1, 5], 0.5)],
      [say('h:oh-oo', 0.24, [4, 1], 0.55, 0.14), say('m:eh-mm', 0.24, [0, -2], 0.42)],
      [say('y:eh-mm', 0.34, [0, 4, 1], 0.5)],
    ],
  },
  'voice-scared': {
    voice: SCARED,
    takes: [
      [say('ee', 0.14, [2, 4], 0.5, 0.05), say('ee', 0.14, [3, 5], 0.55, 0.05), say('ee-oo', 0.4, [5, 6, 2], 0.6)],
      [say('oh-oo', 0.18, [4, 2], 0.6, 0.07), say('oh-oo', 0.42, [5, 3, 0], 0.6)],
      [say('h:oo-ee', 0.62, [0, 3, 5, 4], 0.52)],
    ],
  },
  'voice-silly': {
    voice: SILLY,
    takes: [
      [
        say('b:oo-ee-oo', 0.34, [-4, 7, -2], 0.75, 0.03),
        say('b:ah', 0.14, [0, 2], 0.7, 0.02),
        say('b:oo-ee', 0.26, [2, 9], 0.75),
      ],
      [
        say('w:ah', 0.13, [2, 0], 0.7, 0.02),
        say('b:ah', 0.13, [4, 2], 0.7, 0.02),
        say('w:ah', 0.13, [2, 0], 0.7, 0.02),
        say('b:ah-ee', 0.3, [5, 7, 4], 0.75),
      ],
      [
        say('h:ee', 0.11, [7, 6], 0.6, 0.035),
        say('h:ee', 0.11, [5, 4], 0.65, 0.035),
        say('h:ee', 0.11, [7, 6], 0.65, 0.035),
        say('h:ee-ah', 0.24, [9, 4], 0.7),
      ],
    ],
  },
  'voice-jumpy': {
    voice: JUMPY,
    takes: [
      [
        say('h:ah-oo', 0.13, [0, 4], 0.75, 0.08),
        say('h:ah-oo', 0.13, [2, 7], 0.8, 0.08),
        say('y:ee', 0.18, [7, 12], 0.8),
      ],
      [say('k:ah', 0.1, [3, 5], 0.7, 0.05), say('k:ah', 0.1, [5, 7], 0.7, 0.05), say('w:ee', 0.28, [2, 10, 8], 0.8)],
      [say('y:ah', 0.14, [7, 3], 0.75, 0.05), say('y:ah', 0.14, [9, 5], 0.8, 0.05), say('y:ee', 0.2, [5, 12], 0.8)],
    ],
  },
  'voice-curious': {
    voice: CURIOUS,
    takes: [
      [say('mm', 0.2, [0, -1], 0.5, 0.05), say('m:oo-ee', 0.42, [-1, 2, 8], 0.65)],
      [say('w:oo-ah-oo', 0.6, [0, -1, 3, 9], 0.65)],
      [say('eh', 0.14, [4, 3], 0.6, 0.09), say('w:oo-ah', 0.36, [0, 2, 7], 0.65)],
    ],
  },
  'voice-sleepy': {
    voice: SLEEPY,
    takes: [
      [say('h:oh-ah-oh-mm', 1.35, [1, 6, 7, 2, -4], 0.55)],
      [say('mm', 0.7, [-1, 0, -2], 0.4, 0.12), say('mm-oo-mm', 0.75, [-2, -1, -5], 0.42)],
      [say('oo-ah-mm', 0.9, [3, 4, 0, -3], 0.48, 0.1), say('mm', 0.4, [-3, -5], 0.35)],
    ],
  },
  'voice-happy': {
    voice: HAPPY,
    takes: [
      [say('y:ah', 0.16, [0, 2], 0.75, 0.02), say('h:ah-ee', 0.42, [5, 9, 7], 0.85)],
      [say('w:ee', 0.3, [2, 7, 7], 0.75, 0.05), say('y:ah-ee', 0.3, [4, 9, 6], 0.8)],
      // the first four notes of the game: G A E D
      [
        say('m:ee', 0.17, [-2, -2], 0.7),
        say('w:ah', 0.17, [0, 0], 0.72),
        say('b:ee', 0.36, [7, 7], 0.85),
        say('w:ah', 0.42, [5, 5, 4.9], 0.75),
      ],
    ],
  },
};

const LEVELS: Partial<Record<keyof typeof PHRASES, number>> = {
  'voice-shy': -22,
  'voice-sleepy': -22,
  'voice-gloomy': -20,
};

/** A voice in the garden air, not in a cupboard. */
export const voiced = (voice: Voice, syllables: Syllable[], random: Random): Mono => {
  const sound = speak(voice, syllables, random);
  return new Canvas(sound.length / 44_100 + 0.35).put(sound).room('near', 0.16).done(140);
};

export const voiceSounds = Object.fromEntries(
  Object.entries(PHRASES).map(([id, { voice, takes }]) => [
    id,
    effect(takes.length, LEVELS[id as keyof typeof PHRASES] ?? -18.5, (random, i) => voiced(voice, takes[i]!, random)),
  ]),
) as Record<keyof typeof PHRASES, Effect>;
