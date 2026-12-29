/**
 * What is asked in the very first meeting. It is a rehearsal: no rule counts anything here and every answer is fine. What really
 * happens is `starter.choose`.
 */
import type { ElementId, MoodId, Species } from '@game/core';
import { charmEffect, ELEMENTS, hash32, MOODS, Rng, SOFT_SPOTS } from '@game/core';

export interface Rehearsal {
  /** Three faces, one of them is right. */
  feelings: MoodId[];
  /** Three charms: the soft spot and two that feel nice. */
  charms: ElementId[];
  soft: ElementId;
}

/** Feelings with nearly the same face. The first question of a life as a keeper is an easy one. */
const ALIKE: Record<MoodId, readonly MoodId[]> = {
  shy: ['scared', 'gloomy'],
  scared: ['shy', 'jumpy'],
  sleepy: ['gloomy', 'shy'],
  gloomy: ['sleepy', 'shy'],
  jumpy: ['silly', 'scared'],
  silly: ['jumpy', 'curious'],
  curious: ['silly', 'jumpy'],
  grumpy: ['gloomy'],
};

/** The same player gets the same questions, also when the app was closed in between. */
export function rehearsalFor({ element, mood }: Pick<Species, 'element' | 'mood'>, playerId: string): Rehearsal {
  const rng = new Rng(hash32(playerId, 'welcome'));
  const others = rng.shuffle(MOODS.filter((one) => one !== mood && !ALIKE[mood].includes(one))).slice(0, 2);
  const soft = SOFT_SPOTS[element][0].needs;
  const nice = rng.shuffle(ELEMENTS.filter((one) => charmEffect(one, element) === 'plain')).slice(0, 2);
  return { feelings: rng.shuffle([mood, ...others]), charms: rng.shuffle([soft, ...nice]), soft };
}
