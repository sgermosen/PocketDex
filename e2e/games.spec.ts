/**
 * The eight soothing games, each of them played by a hand with a gesture, with big buttons and in calm motion. The gallery opens them as the
 * meeting does, and shows afterwards how well it went. A child never sees that number.
 */
import type { MiniGameId, MoodId } from '@game/core';
import { MINI_GAMES, miniGameFor } from '@game/core';
import type { Game, Size } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import type { Played } from './support/games.ts';
import { holdTime, pass, play } from './support/games.ts';

const WAYS = {
  gesture: {},
  big: { bigButtons: true },
  calm: { calmMotion: true },
} as const;
type Way = keyof typeof WAYS;
const moods = Object.keys(MINI_GAMES) as MoodId[];
/** In calm motion these are played like with big buttons: nothing flies and nothing closes in. */
const STILL: readonly MiniGameId[] = ['tippy-tap', 'tickle-bubbles'];

async function start(game: Game, mood: MoodId, way: Way = 'gesture'): Promise<Played> {
  await game.do((g, change) => g.stores.device.getState().change(change), {
    bigButtons: false,
    calmMotion: false,
    ...WAYS[way],
  });
  const id = MINI_GAMES[mood];
  await game.do((g, page) => g.nav.push('gallery', { page }), `games/${id}`);
  await expect(async () => {
    await pass(game, 0.1);
    expect(await game.page.getByTestId('game-glass').isVisible()).toBe(true);
  }).toPass({ intervals: [0] });
  // everything has come in, and nothing has happened yet
  await pass(game, 0.6);
  return {
    spec: miniGameFor(mood, 'classic', 'common'),
    big: way === 'big' || (way === 'calm' && STILL.includes(id)),
  };
}
async function leave(game: Game): Promise<void> {
  await game.do((g) => g.nav.back());
  await pass(game, 0.5);
}
async function score(game: Game): Promise<number> {
  await pass(game, 1);
  return Number(await game.page.getByTestId('game-score').textContent());
}

/** Played to the end once with a gesture and once with big buttons. The others are left in the middle, which has to be possible at any time. */
const ROUNDS: ReadonlyArray<{ size: Size; way: Way; whole?: true }> = [
  { size: 'phone', way: 'gesture', whole: true },
  { size: 'phone', way: 'big', whole: true },
  { size: 'phone', way: 'calm' },
  { size: 'small', way: 'gesture' },
  { size: 'small', way: 'big' },
  { size: 'small', way: 'calm' },
  { size: 'tablet', way: 'gesture' },
];

for (const mood of moods) {
  const id = MINI_GAMES[mood];
  test(`${id} helps a ${mood} friend, in every way to play`, async ({ game }) => {
    test.setTimeout(170_000);
    await game.open({ age: 'kid' });
    await holdTime(game);
    for (const { size, way, whole } of ROUNDS) {
      const name = `${id}-${size}-${way}`;
      await game.page.setViewportSize(SIZES[size]);
      const played = await start(game, mood, way);
      await game.picture(`${name}-begins`, { languages: [size === 'small' ? 'es' : 'en'] });
      for await (const moment of play(game, played)) {
        await game.picture(`${name}-${moment}`);
        if (moment === 'plays' && !whole) break;
      }
      await game.page.mouse.up();
      if (whole) expect(await score(game), name).toBeGreaterThanOrEqual(0.8);
      await leave(game);
    }
  });
}

test('a child who only looks is not hurried, and the game goes away by itself', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const { spec } = await start(game, 'gloomy');
  await pass(game, spec.seconds);
  await expect(game.page.getByTestId('game-glass')).toBeVisible();
  await pass(game, 5);
  await expect(game.page.getByTestId('game-glass')).toHaveCount(0);
  expect(await score(game)).toBe(0);
});

test('whoever has had enough can stop after a while, and keeps what was reached', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const played = await start(game, 'gloomy');
  const enough = game.page.getByTestId('game-enough');
  await expect(enough).toHaveCount(0);
  for await (const _ of play(game, played)) break;
  await game.page.mouse.up();
  await pass(game, 5);
  await game.picture('enough', { also: ['small'] });
  await enough.click();
  const reached = await score(game);
  expect(reached).toBeGreaterThan(0.2);
  expect(reached).toBeLessThan(0.9);
});

test('a game waits while something else lies over it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const played = await start(game, 'shy');
  await game.do((g) => g.nav.push('settings'));
  await pass(game, played.spec.seconds * 2);
  await leave(game);
  for await (const _ of play(game, played));
  expect(await score(game)).toBeGreaterThanOrEqual(0.8);
});
