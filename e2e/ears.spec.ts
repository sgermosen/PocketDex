/**
 * Nobody looks at the glass: the game is played by what an iPhone with VoiceOver would hear (`g.ears()`, apps/mobile/src/debug/ears.ts).
 * "> ..." is a title that the reader has jumped to. What a real reader makes of it is line H8 of apps/mobile/README.md.
 */
import { content } from '@game/content';
import { SOFT_SPOTS } from '@game/core';
import type { Locator } from '@playwright/test';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { drawRibbon } from './support/meet.ts';

const part = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
/** Things that breathe or sway never lie still, and a double tap does not wait for that. */
const touch = async (game: Game, id: string): Promise<void> => {
  await expect(part(game, id)).toBeVisible({ timeout: 40_000 });
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await part(game, id).click({ force: true });
};
/** What was heard and not asked for yet. */
const waiting = new WeakMap<Game, string[]>();
async function listen(game: Game): Promise<string[]> {
  const lines = [...(waiting.get(game) ?? []), ...(await game.do((g) => g.ears()))];
  waiting.set(game, lines);
  return lines;
}
/** Waits for a line, and gives everything that was heard before it, and the line itself. */
async function until(game: Game, line: string | RegExp): Promise<string[]> {
  const isIt = (one: string): boolean => (typeof line === 'string' ? one === line : line.test(one));
  await expect
    .poll(async () => (await listen(game)).find(isIt) ?? 'nobody has said it', { timeout: 40_000 })
    .toMatch(line);
  const lines = waiting.get(game)!;
  return lines.splice(0, lines.findIndex(isIt) + 1);
}
/** Everything that was heard until it is quiet. */
async function silence(game: Game): Promise<string[]> {
  await game.settled(1_200);
  const lines = await listen(game);
  waiting.set(game, []);
  return lines;
}

test('the first five minutes, from the attic to the door', async ({ game }) => {
  test.setTimeout(240_000);
  const FRIEND = content.speciesById.get('fortling')!;
  await game.open({ as: 'new' });
  await game.do((g) => g.ears());
  await expect(part(game, 'beat-1')).toBeVisible();
  for (let touches = 0; touches < 3; touches++) await part(game, 'wake').click();
  await touch(game, 'welcome-next');
  await until(game, 'Wick. I’m Wick. And who is playing?');
  await touch(game, 'age-kid');
  await until(game, 'Wick. Is this you? Tap to try!');
  await silence(game);
  await touch(game, 'keeper-rename');
  await until(game, /^Your name in the game: /);
  await touch(game, 'keeper-done');

  // one double tap for each bubble: nobody has to finish letters that they do not see
  for (const line of [
    /^Nana Mira\. This is the Hollow/,
    /^Wick\. It is so foggy/,
    /^Count Hurry\./,
    /^Nana Mira\. That was my/,
  ]) {
    await until(game, line);
    await touch(game, 'story-next');
  }
  await until(game, 'Wick. Who comes with you? Touch them!');
  await touch(game, 'friend-fortling');
  await until(game, `Nana Mira. ${FRIEND.moment}`);
  await touch(game, 'friends-come');
  await until(game, /How does it feel\?$/);
  await touch(game, `feeling-${FRIEND.mood}`);
  await until(game, 'Wick. What does it need?');
  await touch(game, `charm-${SOFT_SPOTS[FRIEND.element][0].needs}`);
  await touch(game, 'game-enough');
  await until(game, 'Wick. Draw along the light.');
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await drawRibbon(game, FRIEND.seal);
  await until(game, `${FRIEND.name} comes with you!`);
  const page = await until(game, /^A new page in your album/);
  expect(page.at(-1)).toContain(FRIEND.moment);
  await silence(game);
  await touch(game, 'meeting-go-on');

  // the three rules come before the question, and are not cut off by it
  const door = await until(game, 'Wick. Shall we go for a walk?');
  expect(door).toEqual(['Eyes up. Hand in hand at the street. Stand still to play.', 'Wick. Shall we go for a walk?']);
});

test('a question is heard as soon as it opens, and what lies below it is silent', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await silence(game);
  await game.tap('To the campfire');
  await until(game, '> Go home now? The light comes with us.');
  // Wick on the globe behind it has something new to say in another language
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  expect((await silence(game)).filter((line) => line.startsWith('Wick.'))).toEqual([]);
  await game.page.getByTestId('dialog-no').click();
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  await silence(game);

  await game.do((g) => g.nav.push('parents'));
  await until(game, '> Ask your grown-up');
  const before = await game.page.getByTestId('grown-up-sum').textContent();
  for (const key of ['1', 'sign-check']) await touch(game, `grown-up-key-${key}`);
  const wrong = (await until(game, /^Try again\. /)).at(-1);
  const after = await game.page.getByTestId('grown-up-sum').textContent();
  expect(after).not.toBe(before);
  expect(wrong, 'the numbers are others now, and nobody sees that').toBe(`Try again. ${after}`);
});

test('every step of an account begins at its title, and says what is not right yet', async ({ game }) => {
  await game.open();
  await game.do((g) => g.ears());
  await game.do((g) => {
    g.grownUp('yes');
    g.nav.push('account', { step: 'register' });
  });
  await until(game, '> A new account');
  await touch(game, 'account-next');
  await until(game, '> A new account');
  await part(game, 'account-year').fill('1785');
  // nobody types that fast: until then a touch counts as the second half of a double tap on the page before
  await game.settled();
  await touch(game, 'account-next');
  await until(game, 'That year cannot be right. Have another look.');
  await part(game, 'account-year').fill('1985');
  await touch(game, 'account-next');
  await until(game, '> A new account');
  await part(game, 'account-email').fill('teapot@family.test');
  await part(game, 'account-password').fill('teapot');
  await game.settled();
  await touch(game, 'account-next');
  await until(game, /more signs and it is long enough/);
});
