/** Somebody and a well at the same time: two pictures, two buttons and a sentence share the narrowest line of the game. */

import { largeLetters } from './support/evening.ts';
import { expect, SIZES, test } from './support/game.ts';

test('somebody beside a well: one thing while they walk, both when they stand, and every word can be read', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.call('couchameleon');
    g.well();
    await g.walk(20, 45);
  });
  const well = game.control('Open the well');
  await expect(game.text(/First we stand still/)).toBeVisible();
  await expect(well).toBeHidden();
  await game.picture('walks', { also: ['small'] });

  await expect(well).toBeVisible({ timeout: 20_000 });
  await game.picture('stands', { also: ['small', 'tablet'] });

  // the longest names of the album are one word
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({
      player: { ...player, album: { ...player.album, couchameleon: { seen: 1, purified: 1 } as never } },
    })),
  );
  await expect(game.text('Couchameleon')).toBeVisible();
  await game.picture('friend', { also: ['small'] });

  await game.page.setViewportSize(SIZES.small);
  await largeLetters(game);
  await game.picture('friend-large-letters', { languages: ['en'] });
});
