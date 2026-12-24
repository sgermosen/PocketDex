/** The eight soothing games, one per feeling. Rules and difficulty are data; the app draws them. */

import { BALANCE } from './balance.ts';
import type { MoodId, Rarity } from './ids.ts';
import { rarityRank } from './ids.ts';
import type { Profile } from './state.ts';

export const MINI_GAMES = {
  /** Hold while the circle grows, let go while it shrinks. steps = breaths. */
  grumpy: 'big-breaths',
  /** Rub the little heart until it glows. steps = warmth needed. */
  gloomy: 'warm-heart',
  /** Keep the finger still while it peeks out. steps = peeks. */
  shy: 'statue',
  /** Light the lanterns in the order they appeared. steps = lanterns. */
  scared: 'night-lights',
  /** Pop the giggle bubbles, not the sneezy ones. steps = bubbles. */
  silly: 'tickle-bubbles',
  /** Tap when the ring meets the feet. steps = hops. */
  jumpy: 'tippy-tap',
  /** Repeat its little dance. steps = moves. */
  curious: 'copycat',
  /** Rock it with slow swipes. steps = swings. */
  sleepy: 'lullaby',
} as const satisfies Record<MoodId, string>;
export type MiniGameId = (typeof MINI_GAMES)[MoodId];

export interface MiniGameSpec {
  id: MiniGameId;
  mood: MoodId;
  /** The game ends by itself after this time with whatever score was reached. */
  seconds: number;
  steps: number;
  /** 1 = normal tempo. */
  speed: number;
  /** Size of the timing or distance window; larger is easier. */
  tolerance: number;
}

const BASE: Record<MoodId, { seconds: number; steps: number }> = {
  grumpy: { seconds: 20, steps: 3 },
  gloomy: { seconds: 14, steps: 10 },
  shy: { seconds: 16, steps: 3 },
  scared: { seconds: 20, steps: 4 },
  silly: { seconds: 15, steps: 12 },
  jumpy: { seconds: 14, steps: 6 },
  curious: { seconds: 20, steps: 4 },
  sleepy: { seconds: 18, steps: 6 },
};

/** Difficulty follows the helper mode and the rarity, gently. */
export function miniGameFor(mood: MoodId, helper: Profile['helper'], rarity: Rarity): MiniGameSpec {
  const base = BASE[mood];
  const rank = rarityRank(rarity);
  const h = BALANCE.purify.helper[helper];
  const small = helper === 'little' ? 0.7 : helper === 'explorer' ? 1.2 : 1;
  return {
    id: MINI_GAMES[mood],
    mood,
    seconds: base.seconds,
    steps: Math.max(2, Math.round(base.steps * small * (1 + rank * 0.12))),
    speed: (helper === 'little' ? 0.8 : helper === 'explorer' ? 1.15 : 1) * (1 + rank * 0.05),
    tolerance: h.tolerance * (1 - rank * 0.05),
  };
}
