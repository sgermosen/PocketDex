/** The workshop page with every component: shows at once when something in the design system breaks. */
import { expect, test } from './support/game.ts';

test('the app starts, a guest can play, and the gallery opens', async ({ game }) => {
  await game.open({ age: 'kid' });
  expect((await game.state()).phase).toBe('playing');
  await game.do((g) => g.nav.push('gallery'));
  await game.at('gallery');
  await expect(game.control('Let’s go!').first()).toBeVisible();
});
