/** The workshop page with every component: shows at once when something in the design system breaks. */
import { expect, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

test('the app starts, a guest can play, and the gallery opens', async ({ game }) => {
  await game.open({ age: 'kid' });
  expect((await game.state()).phase).toBe('playing');
  await game.do((g) => g.nav.push('gallery'));
  await game.at('gallery');
  await expect(game.control('Let’s go!').first()).toBeVisible();
});

for (const letters of [1, 2])
  test(`a phone lays every building block out as it is here, with letters of ${letters}`, async ({ game }) => {
    await game.open({ age: 'kid', letters });
    for (const page of ['controls', 'surfaces', 'pieces', 'cosmetics', 'icons', 'type'] as const) {
      await game.do((g, page) => g.nav.push('gallery', { page }), page);
      await expect(game.page.getByTestId(`gallery-${page}`)).toBeVisible();
      await game.settled(500);
      expect.soft(await unlikeOnAPhone(game.page), page).toEqual([]);
      await game.do((g) => g.nav.back());
    }
  });
