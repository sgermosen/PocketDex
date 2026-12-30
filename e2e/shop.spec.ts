/** The market stall of Nana Mira: everything can be looked at, only the button buys, and nobody hears about real money. */

import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { listen } from './support/voice.ts';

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
  // longer than the button rests: as long as somebody drums, it does not come back
  for (let i = 0; i < 22; i++) {
    await game.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await game.page.waitForTimeout(120);
  }
  expect((await player(game)).wallet.buttons).toBe(2940);
  await expect(game.control(/^Buy, 60/)).toBeVisible();
});

test('two quick taps buy a hat, and do not put it on unasked', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await buttons(game, 3000);
  await open(game, 'wardrobe');
  await game.tap(/^Party Hat/);
  await game.page.getByTestId('buy').dblclick();
  await expect(game.text('It suits you.')).toBeVisible();
  const { wardrobe, wallet } = await player(game);
  expect(wardrobe.owned).toContain('hat-party');
  expect(wardrobe.equipped.hat).toBeUndefined();
  expect(wallet.buttons).toBe(2820);
});

test('many fingers at once: plates, shelves and the way back', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await buttons(game, 3000);
  await open(game, 'wardrobe');
  await game.hold([/^Big Sun Hat/, 'Helpers'], 80);
  await game.hold(['Treats', 'Garden'], 80);
  await game.tap('Clothes');
  for (const name of [/^Big Sun Hat/, /^Rain Hood/, 'Treats', /^Bakery Basket/, 'Clothes', /^Big Sun Hat/])
    await game.control(name).first().click({ noWaitAfter: true });
  await expect(game.page.getByTestId('chosen')).toContainText('Big Sun Hat');
  expect((await player(game)).wallet.buttons).toBe(3000);
  // the jar leads here: it neither opens a second stall nor turns the shelf
  await game.page.getByTestId('hud-buttons').click();
  await game.page.getByTestId('hud-buttons').click();
  await expect(game.page.getByTestId('chosen')).toContainText('Big Sun Hat');
  await game.page.getByTestId('back').dblclick();
  await game.at('globe');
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
  // nobody wears a glass
  await game.tap(/^Buy, 240/);
  await expect(game.text('Oh, how lovely.')).toBeVisible();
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

test('everything is read aloud to whoever wishes it, and every control says what it does', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await buttons(game, 100);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await open(game);
  await expect.poll(spoken).toContain('Guess who loves popcorn!');
  await game.tap(/^Treat Basket, 60 buttons/);
  await expect.poll(spoken).toContain('Treat Basket. One of each: marshmallow, blueberry, popcorn, warm milk, apple.');
  await expect(game.page.getByRole('button', { name: 'Buy, 60 buttons' })).toBeVisible();
  await game.tap(/^Buy/);
  await expect.poll(spoken).toContain('It is in your bag now.');
  await game.tap('Garden');
  await game.tap(/^Third Dream Pot/);
  await expect.poll(spoken).toContain('Third Dream Pot. And a third. Wakes up when you are keeper level 10.');
});

/** The number of the keeper level in the HUD, which does not grow on a real phone. */
const LEVEL = /a text is cut: "1"/;

test('large letters on the smallest phone: nothing is cut and the button can be reached', async ({ game }) => {
  await game.open({ age: 'adult', at: MAY, size: 'small' });
  await buttons(game, 3000);
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue, bigButtons: true }), locale);
    await open(game);
    await game.page.getByTestId('offer-market-basket').click();
    await game.settled();
    await largeLetters(game);
    await game.picture(`large-letters-basket-${locale}`, { languages: [locale], fine: [LEVEL] });
    await game.page.getByTestId('back').click();
    await game.at('globe');
    await open(game, 'seeds');
    await game.page.getByTestId('offer-second-pot').click();
    await game.settled();
    await largeLetters(game);
    await expect(game.control('Clothes').or(game.control('Ropa')).first()).toBeInViewport({ ratio: 1 });
    await expect(game.page.getByTestId('shelf')).toBeInViewport({ ratio: 1 });
    await game.picture(`large-letters-asleep-${locale}`, { languages: [locale], fine: [LEVEL] });
    await game.page.getByTestId('back').click();
    await game.at('globe');
    await open(game, 'wardrobe');
    await game.page.getByTestId('offer-wardrobe-outfit-star-pyjamas').click();
    await game.settled();
    await largeLetters(game);
    await game.picture(`large-letters-clothes-${locale}`, { languages: [locale], fine: [LEVEL] });
    await game.page.getByTestId('back').click();
    await game.at('globe');
  }
});

test('whoever has everything finds only their own things, and nothing to be sad about', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await buttons(game, 99_999);
  await game.do((g) =>
    g.stores.game.setState(({ player: who, content }) => ({
      player: {
        ...who,
        level: 60,
        wardrobe: { ...who.wardrobe, owned: content.cosmetics.map(({ id }) => id) },
        pots: [0, 1, 2, 3].map((id) => ({ id, seed: null })),
      },
    })),
  );
  await open(game, 'wardrobe');
  await game.tap(/^Hummi?ng Ribbon|^Bubble Steps/);
  await game.picture('has-everything', { also: ['small', 'tablet'] });
  await game.tap('Use this one');
  await expect(game.page.getByTestId('kind-line').getByText('This is yours')).toBeVisible();
  await game.tap('Garden');
  await game.picture('has-every-pot', { also: ['small'] });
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
