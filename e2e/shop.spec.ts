/** The market stall of Nana Mira: everything can be looked at, only the button buys, and nobody hears about real money. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const MAY = '2026-05-25T15:00';
/** "9,99", "$4.99", "2.99": what a price of the family store would look like. */
const REAL_MONEY = /[€$]|\d[.,]\d\d(?!\d)/;

const open = (game: Game, shelf?: 'supplies' | 'seeds' | 'wardrobe') =>
  game.do((g, wish) => g.nav.push('shop', wish ? { shelf: wish } : undefined), shelf);
const buttons = (game: Game, amount: number) =>
  game.do(
    (g, n) =>
      g.stores.game.setState(({ player }) => ({ player: { ...player, wallet: { ...player.wallet, buttons: n } } })),
    amount,
  );
const player = async (game: Game) => (await game.state()).player;

test('with 36 buttons: everything can be looked at, and the way outside is shown', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await buttons(game, 36);
  await game.tap('36 buttons');
  await game.at('shop');
  await expect(game.text(/Guess who loves popcorn/)).toBeVisible();
  await game.picture('treats', { also: ['small', 'tablet'] });
  await game.tap(/^Treat Basket/);
  await expect(game.text('24 more buttons. A walk brings some.')).toBeVisible();
  await expect(game.page.getByTestId('buy')).toHaveCount(0);
  await expect(game.page.getByTestId('chosen').getByRole('img', { name: 'Popcorn' })).toBeVisible();
  await game.picture('saving', { also: ['small', 'tablet'] });
  await game.tap('Clothes');
  await game.tap(/^Big Sun Hat/);
  await game.picture('saving-near', { also: ['small'] });
  await game.tap(/^Star Pyjamas/);
  await expect(game.text('Every Brumigo you help brings some.')).toBeVisible();
  await expect(game.page.getByRole('progressbar', { name: '36 of 520' })).toBeVisible();
  await game.picture('saving-long', { also: ['small'] });
  expect((await player(game)).wallet.buttons).toBe(36);
  await game.tap('Back');
  await game.at('globe');
});

test('a basket, and two jars of fireflies until it is enough', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await buttons(game, 3000);
  await open(game);
  await game.tap(/^Market Basket/);
  await game.picture('basket', { also: ['small', 'tablet'] });
  await game.tap(/^Buy, 70/);
  await expect(game.text('It is in your bag now.')).toBeVisible();
  expect((await player(game)).bag).toMatchObject({ 'mango-cube': 1, strawberry: 1 });
  expect((await player(game)).wallet.buttons).toBe(2930);
  await game.picture('bought', { languages: ['en'], also: ['small'] });
  // a moment later one more is possible
  await expect(game.control(/^Buy, 70/)).toBeVisible();

  await game.tap('Helpers');
  await game.picture('helpers', { also: ['small'] });
  await game.tap(/^Firefly Jar/);
  await game.tap(/^Buy, 80/);
  await expect(game.control(/^Buy, 80/)).toBeVisible();
  await game.tap(/^Buy, 80/);
  await expect(game.text('That is enough for today. Tomorrow is another day.')).toBeVisible();
  await expect(game.page.getByTestId('buy')).toHaveCount(0);
  await game.picture('enough', { also: ['small'] });
  expect((await player(game)).bag['firefly-jar']).toBe(2);
});

test('a small finger that drums buys one basket', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await buttons(game, 3000);
  await open(game);
  await game.tap(/^Treat Basket/);
  const box = (await game.page.getByTestId('buy').boundingBox())!;
  for (let i = 0; i < 6; i++) {
    await game.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await game.page.waitForTimeout(90);
  }
  expect((await player(game)).wallet.buttons).toBe(2940);
});

test('three hats are tried on, and nothing has changed', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await buttons(game, 3000);
  await open(game, 'wardrobe');
  await expect(game.text(/Looking costs nothing/)).toBeVisible();
  await game.picture('clothes', { also: ['small', 'tablet'] });
  const before = await player(game);
  for (const hat of [/^Big Sun Hat/, /^Party Hat/, /^Frog Hat/]) await game.tap(hat);
  await game.picture('trying-on', { also: ['small', 'tablet'] });
  const after = await player(game);
  expect(after.wardrobe).toEqual(before.wardrobe);
  expect(after.wallet).toEqual(before.wallet);
  await game.tap('Treats');
  await expect(game.page.getByTestId('chosen')).toHaveCount(0);
  await game.tap('Back');
  await game.at('globe');
});

test('a hat is bought and put on, also without a network', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await buttons(game, 3000);
  await game.do((g) => g.offline(true));
  await open(game, 'wardrobe');
  await game.tap(/^Big Sun Hat/);
  await game.tap(/^Buy, 220/);
  await expect(game.text('It suits you.')).toBeVisible();
  await game.picture('suits-you', { also: ['small', 'tablet'] });
  expect((await player(game)).wardrobe.owned).toContain('hat-sun');
  expect((await player(game)).wardrobe.equipped.hat).toBeUndefined();
  await game.tap('Put it on');
  expect((await player(game)).wardrobe.equipped.hat).toBe('hat-sun');
  await game.tap(/^Big Sun Hat\. This is yours/);
  await expect(game.page.getByTestId('kind-line').getByText('This is yours')).toBeVisible();
  await game.picture('worn', { also: ['small'] });
  await game.tap(/^Berry Glass/);
  await game.picture('glass', { also: ['small'] });
});

test('a pot sleeps until its level, then it moves into the garden', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await buttons(game, 700);
  await open(game, 'seeds');
  await expect(game.text('One more pot is one more dream.')).toBeVisible();
  await game.tap(/^Second Dream Pot/);
  await expect(game.page.getByTestId('kind-line').getByText('Wakes up when you are keeper level 4')).toBeVisible();
  await game.picture('asleep', { also: ['small'] });
  await game.do((g) => g.stores.game.setState(({ player: who }) => ({ player: { ...who, level: 4 } })));
  await game.tap(/^Buy, 600/);
  await expect(game.text('It is in your garden now.')).toBeVisible();
  expect((await player(game)).pots).toHaveLength(2);
  await expect(game.control(/^Second Dream Pot\. This is yours/)).toBeVisible();
  await game.picture('pot', { also: ['small'] });
});

test('nobody finds real money here, on no shelf and in no language', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await open(game);
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    for (const tab of await game.page.getByTestId('counter').getByRole('tab').all()) {
      await tab.click();
      await expect(game.page.getByTestId('shelf').getByRole('radio').first()).toBeVisible();
      await expect(game.page.getByText(REAL_MONEY).filter({ visible: true })).toHaveCount(0);
      for (const id of ['outfit-dragon', 'outfit-bee', 'lantern-toast', 'pack-cloud'])
        await expect(game.page.getByTestId(`offer-family-${id}`)).toHaveCount(0);
    }
  }
});

test('for the left hand, with big buttons and in calm mode', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await buttons(game, 3000);
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true, bigButtons: true, calmMotion: true }));
  await open(game, 'wardrobe');
  await game.tap(/^Leaf Steps/);
  await game.picture('left-handed', { also: ['small'] });
});

test('the keeper on its podium wears it at once', async ({ game }) => {
  test.setTimeout(180_000);
  await game.open({ age: 'kid', at: MAY, stage: true });
  await buttons(game, 3000);
  await open(game, 'wardrobe');
  await game.tap(/^Frog Hat/);
  await game.picture('podium-frog', { languages: ['en'], also: ['small'] });
  await game.tap(/^Berry Glass/);
  await game.picture('podium-glass', { languages: ['en'], also: ['small'] });
});
