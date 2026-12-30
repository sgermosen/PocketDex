/** The second pair of eyes plays the wardrobe (T-045). It goes away with the task. */
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';

const MAY = '2026-05-25T15:00';
const SOME = ['hat-frog', 'hat-party', 'outfit-raincoat', 'pack-teddy', 'lantern-jar', 'ribbon-coral', 'trail-leaves', 'globe-berry'];
const give = (game: Game, ids: readonly string[] = SOME) =>
  game.do((g, all) => g.give(all.map((id) => ({ type: 'cosmetic' as const, id }))), ids);
const wardrobe = async (game: Game) => {
  await game.do((g) => g.nav.push('wardrobe'));
  await game.at('wardrobe');
  await game.settled();
};
test('try grandmother', async ({ game }) => {
  await game.open({ age: 'adult', at: MAY, size: 'small', stage: true });
  await give(game);
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true }));
  await wardrobe(game);
  await game.page.getByTestId('thing-hat-acorn').click();
  await largeLetters(game);
  await game.do((g) => g.stage(undefined, true));
  await game.picture('try-grandmother', { also: ['phone'], languages: ['en'] });
  await game.page.getByTestId('drawer-me').click();
  await game.do((g) => g.stage(undefined, true));
  await game.picture('try-grandmother-me', { also: ['phone'], languages: ['en'] });
});
// look 1
