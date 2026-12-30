/**
 * The first day of a family, from the dark attic to the campfire, and the morning after it. It is played by the same finger as in the real Android
 * app (tools/finger/play.ts, `npm run look -- finger`): it knows only what a screen reader knows, and touches the glass. There it needs more than an
 * hour and here some minutes, so whoever moves a button hears of it from this test first.
 */
import { join } from 'node:path';
import { play } from '../tools/finger/play.ts';
import { Player } from '../tools/finger/player.ts';
import { bodyOf } from './support/finger.ts';
import { expect, PATIENCE, test } from './support/game.ts';
import { root } from './support/ports.mjs';

test('a finger plays the first day, without knowing what is behind the glass', async ({ game }) => {
  test.setTimeout(420_000 * PATIENCE);
  await game.open({ as: 'new' });
  const { hand, legs, phone } = await bodyOf(game);
  const player = new Player(phone, join(root, '.shots/first-day'), hand, legs);
  const well = await play(player);
  expect(
    player.said.filter((line) => /^(✘| {4})/.test(line)),
    'nobody should get stuck',
  ).toEqual([]);
  expect(well).toBe(true);
  expect([...player.mute], 'without a name for a screen reader, and on which pictures').toEqual([]);
});
