/** Scratch: does the door at night open also when the first guest was written into the storage? */
import { expect, test } from './support/game.ts';
test('door at night after a saved guest', async ({ game }) => {
  for (const [at, ready] of [['2026-05-30T15:00', 'door-not-today'], ['2026-05-30T21:30', 'door-good-night']] as const) {
    await game.open({ as: 'new', at });
    await game.do((g, time) => {
      g.stores.game.getState().startGuest({ ageBand: 'kid' });
      g.run({ type: 'starter.choose', speciesId: 'plumpo' });
      g.nav.reset('welcome');
      return g.setTime(time);
    }, at);
    await expect(game.page.getByTestId(ready).filter({ visible: true })).toBeVisible({ timeout: 15_000 });
    await game.do((g) => g.save());
  }
});
test('a red test tells what was there', async ({ game }) => {
  await game.open();
  await expect(game.text('Nobody ever wrote this')).toBeVisible({ timeout: 1_000 });
});
