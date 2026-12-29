/** Every soothing game, played by a perfect hand, by nobody, and by somebody who makes mistakes. */
import type { MiniGameId, MiniGameSpec, MoodId } from '@game/core';
import { MINI_GAMES, miniGameFor, RARITIES, Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import { modelOf, PERFECT, playOn } from './robots.ts';

const HELPERS = ['little', 'classic', 'explorer'] as const;
const games = Object.entries(MINI_GAMES) as Array<[MoodId, MiniGameId]>;
const ways = games.flatMap(([mood, id]) => [false, true].map((big) => ({ mood, id, big })));

/** All fifteen difficulties of a feeling. */
const specs = (mood: MoodId): MiniGameSpec[] =>
  HELPERS.flatMap((helper) => RARITIES.map((rarity) => miniGameFor(mood, helper, rarity)));

describe.each(ways)('$id, big buttons: $big', ({ mood, id, big }) => {
  const model = modelOf(id);
  const hand = PERFECT[id];

  it('is 1 when it is played perfectly, for everybody and every rarity', () => {
    for (const spec of specs(mood))
      for (const seed of [1, 7, 99]) {
        const end = playOn(model, model.begin(spec, new Rng(seed), big), (state) => hand(state, big));
        expect({ spec, seed, score: Math.round(model.score(end) * 100) / 100 }).toEqual({ spec, seed, score: 1 });
        expect(model.share(end), JSON.stringify(spec)).toBeCloseTo(1);
      }
  });

  it('is 0 when nobody touches anything', () => {
    for (const spec of specs(mood)) {
      const end = playOn(model, model.begin(spec, new Rng(7), big), null);
      // hands off is exactly what the shy one asks for
      expect(model.score(end), JSON.stringify(spec)).toBe(id === 'statue' && big ? 1 : 0);
    }
  });

  it('ends by itself', () => {
    for (const spec of specs(mood))
      for (const play of [null, (state: unknown) => hand(state, big)]) {
        const end = playOn(model, model.begin(spec, new Rng(7), big), play);
        expect(model.finished(end)).toBe(true);
        expect(end.time, JSON.stringify(spec)).toBeLessThanOrEqual(spec.seconds + 1);
      }
  });

  it('never leaves the scale of 0 to 1 and never goes back in time', () => {
    const spec = miniGameFor(mood, 'classic', 'common');
    let state = model.begin(spec, new Rng(3), big);
    for (let i = 0; i < 2_000 && !model.finished(state); i++) {
      const before = state.time;
      state = model.advance(state, 16);
      if (i % 3 === 0) for (const input of hand(state, big)) state = model.touch(state, input);
      expect(state.time).toBeGreaterThanOrEqual(before);
      for (const value of [model.share(state), model.score(state)]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is the same game for the same number', () => {
    const spec = miniGameFor(mood, 'explorer', 'rare');
    expect(model.begin(spec, new Rng(7), big)).toEqual(model.begin(spec, new Rng(7), big));
  });
});
