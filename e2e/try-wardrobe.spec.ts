/** The second pair of eyes plays the wardrobe (T-045). It goes away with the task. */
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { listen } from './support/voice.ts';

const MAY = '2026-05-25T15:00';
const SOME = ['hat-frog', 'hat-party', 'outfit-raincoat', 'pack-teddy', 'lantern-jar', 'ribbon-coral', 'trail-leaves', 'globe-berry'];
const give = (game: Game, ids: readonly string[] = SOME) =>
  game.do((g, all) => g.give(all.map((id) => ({ type: 'cosmetic' as const, id }))), ids);
const wardrobe = async (game: Game) => {
  await game.do((g) => g.nav.push('wardrobe'));
  await game.at('wardrobe');
  await game.settled();
};
const equipped = async (game: Game) => (await game.state()).player.wardrobe.equipped;
const twice = async (game: Game, id: string, ms: number) => {
  const box = (await game.page.getByTestId(id).boundingBox())!;
  const width = game.page.viewportSize()!.width;
  const x = Math.min(box.x + box.width / 2, width - 40);
  const y = box.y + box.height / 2;
  await game.page.mouse.click(x, y);
  await game.page.waitForTimeout(ms);
  await game.page.mouse.click(x, y);
  await game.page.waitForTimeout(600);
};
const openDrawers = (game: Game) =>
  game.page.locator('[data-testid^=drawer-][aria-selected=true]').evaluateAll((all) => all.map((one) => one.getAttribute('data-testid')));

test('try drum', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await give(game);
  await wardrobe(game);
  for (const ms of [60, 200, 350]) {
    await game.page.getByTestId('drawer-hat').click();
    await game.settled();
    await twice(game, 'drawer-lantern', ms);
    console.log('TRY lantern twice', ms, await openDrawers(game));
    await game.page.getByTestId('drawer-outfit').click();
    await game.page.getByTestId('drawer-hat').click();
    await game.settled();
    await twice(game, 'thing-hat-frog', ms);
    console.log('TRY frog twice', ms, JSON.stringify(await equipped(game)));
    await twice(game, 'thing-hat-sun', ms);
    console.log('TRY sun asleep twice', ms, await game.page.getByTestId('about').innerText());
  }
  await game.hold(['Surprise me', 'Frog Hat'], 80);
  await game.hold(['Outfits', 'Hats'], 80);
  await game.settled();
  console.log('TRY two fingers', await openDrawers(game), JSON.stringify(await equipped(game)));
});

test('try voice and order', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await give(game);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await wardrobe(game);
  console.log('TRY focus', await game.page.evaluate(() => document.activeElement?.outerHTML.slice(0, 300)));
  console.log('TRY order', await game.page.getByTestId('wardrobe').ariaSnapshot());
  await game.tap('Frog Hat');
  await game.page.waitForTimeout(600);
  await game.tap(/^Frog Hat/);
  await game.page.waitForTimeout(300);
  await game.tap('Surprise me');
  await game.tap('Like before');
  await game.tap(/^Me$/);
  await game.settled();
  console.log('TRY me order', await game.page.getByTestId('wardrobe').ariaSnapshot());
  await game.page.getByTestId('look-aid').click();
  await game.page.getByTestId('look-aid-glasses').click();
  await game.page.waitForTimeout(300);
  console.log('TRY spoken', JSON.stringify(await spoken()));
});

test('try rich', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  const all = await game.do((g) => g.stores.game.getState().content.cosmetics.map(({ id }) => id));
  await give(game, all);
  await game.page.context().setOffline(true);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await wardrobe(game);
  for (const drawer of ['hat', 'outfit', 'pack', 'lantern', 'ribbon', 'trail', 'globe']) {
    await game.page.getByTestId(`drawer-${drawer}`).click();
    await game.settled();
    await game.page.getByTestId('things').getByRole('radio').last().click();
    await game.picture(`try-rich-${drawer}`, { also: ['small'], languages: ['es'] });
  }
  console.log('TRY rich', JSON.stringify(await equipped(game)));
  await game.page.context().setOffline(false);
});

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
