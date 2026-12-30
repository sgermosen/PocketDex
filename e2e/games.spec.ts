/**
 * The eight soothing games, each of them played by a hand with a gesture, with big buttons and in calm motion. The gallery opens them as the
 * meeting does, and shows afterwards how well it went. A child never sees that number.
 */
import type { MiniGameId, MiniGameSpec, MoodId } from '@game/core';
import { MINI_GAMES, miniGameFor } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { holdTime, pass, play } from './support/games.ts';

/** The gallery gives the same game every time. */
const SEED = 7;
const WAYS = {
  gesture: {},
  big: { bigButtons: true },
  calm: { calmMotion: true },
} as const;
type Way = keyof typeof WAYS;
const moods = Object.keys(MINI_GAMES) as MoodId[];

async function start(game: Game, mood: MoodId, way: Way = 'gesture'): Promise<MiniGameSpec> {
  await game.do((g, change) => g.stores.device.getState().change(change), {
    bigButtons: false,
    calmMotion: false,
    ...WAYS[way],
  });
  await game.do((g, page) => g.nav.push('gallery', { page }), `games/${MINI_GAMES[mood]}`);
  await pass(game, 1);
  await expect(game.page.getByTestId('game-glass')).toBeVisible();
  return miniGameFor(mood, 'classic', 'common');
}
/** Closes the gallery and tells how the game went. */
async function finish(game: Game): Promise<number> {
  await pass(game, 1);
  const score = Number(await game.page.getByTestId('game-score').textContent());
  await game.do((g) => g.nav.back());
  await pass(game, 0.5);
  return score;
}

/** In calm motion these are played like with big buttons. */
const STILL: readonly MiniGameId[] = ['tippy-tap', 'tickle-bubbles'];

for (const mood of moods) {
  const id = MINI_GAMES[mood];
  test(`${id} helps a ${mood} friend, in every way to play`, async ({ game }) => {
    test.setTimeout(150_000);
    await game.open({ age: 'kid' });
    await holdTime(game);
    for (const way of Object.keys(WAYS) as Way[]) {
      const spec = await start(game, mood, way);
      const big = way === 'big' || (way === 'calm' && STILL.includes(id));
      for await (const moment of play(game, { spec, seed: SEED, big }))
        await game.picture(`${id}-${way}-${moment}`, { also: way === 'gesture' ? ['small', 'tablet'] : ['small'] });
      expect(await finish(game), `${id}, ${way}`).toBeGreaterThanOrEqual(0.8);
    }
  });
}

test('a child who only looks is not hurried, and the game goes away by itself', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const { seconds } = await start(game, 'gloomy');
  await pass(game, seconds);
  await expect(game.page.getByTestId('game-glass')).toBeVisible();
  await pass(game, 5);
  await expect(game.page.getByTestId('game-glass')).toHaveCount(0);
  expect(await finish(game)).toBe(0);
});

test('whoever has had enough can stop after a while, and keeps what was reached', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const spec = await start(game, 'gloomy');
  const enough = game.page.getByTestId('game-enough');
  await expect(enough).toHaveCount(0);
  for await (const _ of play(game, { spec, seed: SEED })) break;
  await game.page.mouse.up();
  await pass(game, 5);
  await game.picture('enough', { also: ['small'] });
  await enough.click();
  const score = await finish(game);
  expect(score).toBeGreaterThan(0.2);
  expect(score).toBeLessThan(0.9);
});

test('a game waits while something else lies over it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const spec = await start(game, 'shy');
  await game.do((g) => g.nav.push('settings'));
  await pass(game, spec.seconds * 2);
  await game.do((g) => g.nav.back());
  await pass(game, 1);
  for await (const _ of play(game, { spec, seed: SEED }));
  expect(await finish(game)).toBeGreaterThanOrEqual(0.8);
});
