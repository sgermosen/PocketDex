/** The wardrobe: a touch puts a hat on, another one takes it off, and the figure can always look like the child. */
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { listen } from './support/voice.ts';

const MAY = '2026-05-25T15:00';
const REAL_MONEY = /[€$]|\d[.,]\d\d(?!\d)/;
/** Seven looks and the lantern of the pass: only real money buys them. */
const PAID = [
  'hat-supporter',
  'outfit-dragon',
  'outfit-bee',
  'pack-cloud',
  'lantern-toast',
  'lantern-golden',
  'ribbon-rainbow',
  'globe-starry',
];
/** One per drawer, and a second hat. */
const SOME = [
  'hat-frog',
  'hat-party',
  'outfit-raincoat',
  'pack-teddy',
  'lantern-jar',
  'ribbon-coral',
  'trail-leaves',
  'globe-berry',
];

const give = (game: Game, ids: readonly string[] = SOME) =>
  game.do((g, all) => g.give(all.map((id) => ({ type: 'cosmetic' as const, id }))), ids);
const wardrobe = async (game: Game) => {
  await game.do((g) => g.nav.push('wardrobe'));
  await game.at('wardrobe');
};
const player = async (game: Game) => (await game.state()).player;
const equipped = async (game: Game) => (await player(game)).wardrobe.equipped;
const at = (game: Game, id: string) => game.page.getByTestId(id);
const about = (game: Game) => at(game, 'about');
/** A touch that comes later than the second one of a double tap. */
const notDouble = (game: Game) => game.page.waitForTimeout(500);
/** Two taps on the same place, without looking where things have gone in between. */
const twice = async (game: Game, id: string, ms: number) => {
  await at(game, id).scrollIntoViewIfNeeded();
  await game.settled();
  const box = (await at(game, id).boundingBox())!;
  const x = Math.min(box.x + box.width / 2, game.page.viewportSize()!.width - 40);
  const y = box.y + box.height / 2;
  await game.page.mouse.click(x, y);
  await game.page.waitForTimeout(ms);
  await game.page.mouse.click(x, y);
  await game.settled();
};

test('everything new: the keeper itself is open, and all drawers say where their things wait', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await wardrobe(game);
  await expect(at(game, 'look-picker')).toBeVisible();
  await game.picture('me', { also: ['small', 'tablet'] });
  await game.tap('Hats');
  await expect(about(game)).toContainText('They are waiting out there.');
  await expect(at(game, 'dice')).toHaveCount(0);
  await game.picture('hats-asleep', { also: ['small', 'tablet'] });

  await at(game, 'thing-hat-sun').click();
  await expect(about(game)).toContainText('At Nana’s stall');
  await game.picture('waits-stall', { also: ['small', 'tablet'] });
  await at(game, 'thing-hat-paper-crown').click();
  await expect(about(game)).toContainText('From keeper level 6');
  await game.picture('waits-level', { also: ['small'] });
  await at(game, 'thing-hat-acorn').click();
  await expect(about(game)).toContainText('At the end of “The Long Way Round the Pond” in Backyard Wilds');
  await game.picture('waits-stage', { also: ['small', 'tablet'] });
  await at(game, 'thing-hat-space-helmet').click();
  await expect(about(game)).toContainText('Comes every year with “The Moon’s Journey”');
  await game.picture('waits-festival', { also: ['small'] });
  expect(await equipped(game)).toEqual({});

  // nobody walks without a lantern, and it can not be taken off
  await game.tap('Lanterns');
  await expect(about(game)).toContainText('Nana’s Lantern');
  await at(game, 'thing-lantern-classic').click();
  await expect(about(game)).toContainText('Nana’s Lantern');
  await game.picture('lantern', { also: ['small'] });
});

test('the stall is one touch away, and what was bought there is awake', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await game.do((g) => g.give([{ type: 'buttons', amount: 3000 }]));
  await wardrobe(game);
  await game.tap('Hats');
  await at(game, 'thing-hat-sun').click();
  await game.tap('To Nana’s stall');
  await game.at('shop');
  await game.tap(/^Big Sun Hat/);
  await game.tap(/^Buy, 220/);
  await game.tap('Back');
  await game.at('wardrobe');
  await expect(about(game)).toContainText('Tap one and try it on!');
  await at(game, 'thing-hat-sun').click();
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-sun' });
});

test('one thing from every drawer: on and off, and everything is kept', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await give(game);
  await wardrobe(game);
  await expect(about(game)).toContainText('Tap one and try it on!');
  await game.picture('hats', { also: ['small', 'tablet'] });
  await game.tap('Frog Hat');
  await expect(about(game)).toContainText('Two eyes on top see twice as much.');
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-frog' });
  await expect(game.control('Frog Hat. You are wearing it')).toBeVisible();
  await game.picture('hat-on', { also: ['small', 'tablet'] });
  await game.tap('Party Hat');
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-party' });
  await notDouble(game);
  await game.tap(/^Party Hat/);
  await expect.poll(() => equipped(game)).toEqual({});
  await expect(about(game)).toContainText('Tap one and try it on!');

  await game.tap('Party Hat');
  await game.tap('Outfits');
  await game.tap('Yellow Raincoat');
  await game.tap('Backpacks');
  await game.tap('Teddy Backpack');
  await game.tap('Lanterns');
  await game.tap('Firefly Jar');
  await game.picture('dressed', { also: ['small', 'tablet'] });
  // a lantern stays in the hand: another one takes its place
  await game.tap(/^Firefly Jar/);
  await expect(about(game)).toContainText('Firefly Jar');
  await game.tap('Ribbons');
  await game.tap('Coral Ribbon');
  await game.picture('ribbons', { also: ['small'] });
  await game.tap('Footprints');
  await expect(about(game)).toContainText('Tap one and try it on!');
  await game.tap('Leaf Steps');
  await expect(about(game)).toContainText('You will see it on your next walk.');
  await game.picture('footprints', { also: ['small', 'tablet'] });
  await game.tap('Globes');
  await game.tap('Berry Glass');
  await game.picture('glass', { also: ['small'] });
  const all = {
    hat: 'hat-party',
    outfit: 'outfit-raincoat',
    pack: 'pack-teddy',
    lantern: 'lantern-jar',
    ribbon: 'ribbon-coral',
    trail: 'trail-leaves',
    globe: 'globe-berry',
  };
  await expect.poll(() => equipped(game)).toEqual(all);
  // nothing to save: it is still there tomorrow
  await game.do((g) => g.save());
  await game.reopen();
  expect(await equipped(game)).toEqual(all);
});

test('a small finger that drums, and one that is gone at once', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await give(game);
  await wardrobe(game);
  await game.do((g) => {
    const seen: string[] = [];
    (globalThis as unknown as { seen: string[] }).seen = seen;
    const { run } = g.stores.game.getState();
    g.stores.game.setState({
      run: (command) => {
        seen.push(command.type);
        return run(command);
      },
    });
  });
  // seven touches within one breath, the last one takes the hat off again and on
  await game.page.evaluate(() => {
    const plate = (id: string) => document.querySelector<HTMLElement>(`[data-testid="thing-${id}"]`)!;
    for (const id of ['hat-frog', 'hat-party', 'hat-frog', 'hat-party', 'hat-frog', 'hat-party']) plate(id).click();
  });
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-party' });
  expect(await game.page.evaluate(() => (globalThis as unknown as { seen: string[] }).seen)).toEqual([
    'wardrobe.equip',
  ]);
  await game.page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="thing-hat-frog"]')!.click();
    document.querySelector<HTMLElement>('[data-testid="back"]')!.click();
  });
  await game.at('globe');
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-frog' });
});

test('whoever taps everything twice gets it once', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await give(game);
  await wardrobe(game);
  for (const ms of [40, 200, 330]) {
    // the lantern peeks in at the edge, and its shelf moves on after the first tap
    await twice(game, 'drawer-lantern', ms);
    await expect(at(game, 'drawer-lantern')).toHaveAttribute('aria-selected', 'true');
    await twice(game, 'drawer-hat', ms);
    await expect(at(game, 'drawer-hat')).toHaveAttribute('aria-selected', 'true');
    await twice(game, 'thing-hat-frog', ms);
    expect(await equipped(game)).toEqual({ hat: 'hat-frog' });
    await twice(game, 'thing-hat-sun', ms);
    await expect(about(game)).toContainText('Big Sun Hat');
    await at(game, 'thing-hat-frog').click();
    await expect.poll(() => equipped(game)).toEqual({});
  }
  // two fingers at once
  await game.hold(['Surprise me', 'Frog Hat'], 80);
  await game.hold(['Outfits', 'Hats'], 80);
  await game.at('wardrobe');
});

test('me: everything about the keeper, with glasses and a wheelchair', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await wardrobe(game);
  for (const [part, choice] of [
    ['body', 'tall'],
    ['skin', 's6'],
    ['hair', 'braids'],
    ['hairColor', 'black'],
    ['color', 'teal'],
    ['aid', 'glasses'],
  ] as const) {
    await at(game, `look-${part}`).click();
    await at(game, `look-${part}-${choice}`).click();
    await game.picture(`me-${part}`, { also: ['small'], languages: ['en'] });
  }
  await expect
    .poll(async () => (await player(game)).profile.avatar)
    .toEqual({ body: 'tall', skin: 's6', hair: 'braids', hairColor: 'black', aid: 'glasses', color: '#27aca0' });
  // nobody asks a grown-up, and the name stays the name
  await game.at('wardrobe');
});

test('the dice, and back to what was there before', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await give(game, [...SOME, 'hat-sun', 'outfit-sailor']);
  await wardrobe(game);
  await game.tap('Frog Hat');
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-frog' });
  await expect(at(game, 'undo')).toHaveCount(0);
  for (let i = 0; i < 4; i++) await game.tap('Surprise me');
  await game.picture('dice', { also: ['small', 'tablet'] });
  await expect.poll(() => equipped(game)).not.toEqual({ hat: 'hat-frog' });
  const thrown = await equipped(game);
  const { avatar } = (await player(game)).profile;
  await game.tap(/^Me$/);
  await expect(at(game, 'undo')).toHaveCount(0);
  await game.tap('Surprise me');
  await expect.poll(async () => (await player(game)).profile.avatar.hair).not.toBe(avatar.hair);
  expect((await player(game)).profile.avatar).toMatchObject({ body: avatar.body, skin: avatar.skin, aid: avatar.aid });
  // the hair goes back, and nobody loses the clothes because of a haircut
  await game.tap('Like before');
  await expect.poll(async () => (await player(game)).profile.avatar).toEqual(avatar);
  expect(await equipped(game)).toEqual(thrown);
  await expect(at(game, 'undo')).toHaveCount(0);
  await game.tap('Outfits');
  await game.tap('Like before');
  await expect.poll(() => equipped(game)).toEqual({ hat: 'hat-frog' });
  expect((await player(game)).profile.avatar).toEqual(avatar);
  await expect(at(game, 'undo')).toHaveCount(0);
});

test('nobody finds real money here, and what was given for it is there like everything else', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await wardrobe(game);
  const drawers = ['hat', 'outfit', 'pack', 'lantern', 'ribbon', 'trail', 'globe'];
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    for (const drawer of drawers) {
      await at(game, `drawer-${drawer}`).click();
      await expect(
        at(game, 'things')
          .getByTestId(/^thing-/)
          .first(),
      ).toBeVisible();
      await expect(game.page.getByText(REAL_MONEY).filter({ visible: true })).toHaveCount(0);
      for (const id of PAID) await expect(at(game, `thing-${id}`)).toHaveCount(0);
    }
  }
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  await give(game, PAID);
  await game.tap('Outfits');
  await expect(at(game, 'thing-outfit-dragon')).toBeVisible();
  await game.tap('Bumblebee Suit');
  await expect.poll(() => equipped(game)).toEqual({ outfit: 'outfit-bee' });
});

test('a thing that this version does not know: the drawer opens, nothing is ticked, nothing is touched', async ({
  game,
}) => {
  await game.open({ age: 'kid', at: MAY });
  await give(game);
  await game.do((g) =>
    g.stores.game.setState(({ player: who }) => ({
      player: { ...who, wardrobe: { ...who.wardrobe, equipped: { hat: 'hat-of-tomorrow' } } },
    })),
  );
  await wardrobe(game);
  await expect(about(game)).toContainText('Tap one and try it on!');
  await game.tap('Outfits');
  await game.tap('Hats');
  expect(await equipped(game)).toEqual({ hat: 'hat-of-tomorrow' });
});

test('for the left hand, with big buttons and in calm mode', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await give(game);
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true, bigButtons: true, calmMotion: true }));
  await wardrobe(game);
  await game.tap('Frog Hat');
  await game.tap('Surprise me');
  await game.picture('left-handed', { also: ['small'] });
});

test('everything is read aloud to whoever wishes it', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await give(game);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await wardrobe(game);
  await expect.poll(spoken).toContain('Hats. Tap one and try it on!');
  await game.tap('Frog Hat');
  await expect.poll(spoken).toContain('Frog Hat. Two eyes on top see twice as much.');
  await notDouble(game);
  await game.tap(/^Frog Hat/);
  await expect.poll(spoken).toContain('Frog Hat: back in the drawer.');
  await game.tap('Party Hat');
  await game.tap('Surprise me');
  await game.tap('Like before');
  await expect.poll(spoken).toContain('Party Hat. Nana’s Lantern.');
  await game.tap(/^Me$/);
  await at(game, 'look-aid').click();
  await expect.poll(spoken).toContain('Helpers');
  await at(game, 'look-aid-glasses').click();
  await expect.poll(spoken).toContain('Glasses');
  await game.tap('Surprise me');
  await expect
    .poll(async () => (await spoken()).at(-1))
    .toMatch(/^Hair\. .+\. Hair colour\. .+\. Favourite colour\. .+\.$/);
  await game.tap('Footprints');
  await expect.poll(spoken).toContain('Footprints. Tap one and try it on!');
  await at(game, 'thing-trail-stars').click();
  await expect.poll(spoken).toContain('Star Steps. From keeper level 10.');
});

test('large letters on the smallest phone: nothing is cut', async ({ game }) => {
  await game.open({ age: 'adult', at: MAY, size: 'small' });
  await give(game);
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue, bigButtons: true }), locale);
    await wardrobe(game);
    await at(game, 'thing-hat-acorn').click();
    await game.settled();
    await largeLetters(game);
    await expect(at(game, 'things')).toBeInViewport({ ratio: 1 });
    await game.picture(`large-letters-${locale}`, { languages: [locale] });
    await at(game, 'back').click();
    await expect(at(game, 'wardrobe')).toHaveCount(0);
  }
});

test('without network, on a tablet: everything is owned, and all drawers lie side by side', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY, size: 'tablet' });
  await give(game, await game.do((g) => g.stores.game.getState().content.cosmetics.map(({ id }) => id)));
  await game.page.context().setOffline(true);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await wardrobe(game);
  const drawers = ['hat', 'outfit', 'pack', 'lantern', 'ribbon', 'trail', 'globe'];
  await game.settled();
  for (const drawer of ['me', ...drawers]) await expect(at(game, `drawer-${drawer}`)).toBeInViewport({ ratio: 1 });
  for (const drawer of drawers) {
    await at(game, `drawer-${drawer}`).click();
    await at(game, 'things').getByRole('radio').last().click();
  }
  await expect.poll(async () => Object.keys(await equipped(game)).length).toBe(drawers.length);
  await game.picture('everything', { also: ['small'], languages: ['es'] });
  await game.page.context().setOffline(false);
});

test('on the podium: a hat', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY, stage: true });
  await give(game);
  await wardrobe(game);
  await game.tap('Frog Hat');
  await game.do((g) => g.stage(undefined, true));
  await game.picture('podium-hat', { also: ['small', 'tablet'], languages: ['en'] });
});

test('on the podium: a wheelchair with an outfit, and the glass beside it', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY, stage: true });
  await give(game);
  await wardrobe(game);
  await game.tap('Frog Hat');
  await game.tap(/^Me$/);
  await at(game, 'look-aid').click();
  await at(game, 'look-aid-wheelchair').click();
  await game.tap('Outfits');
  await game.tap('Yellow Raincoat');
  await game.do((g) => g.stage(undefined, true));
  await game.picture('podium-wheelchair', { also: ['small'], languages: ['en'] });
  // hat and raincoat hang beside the keeper: hair and the favourite colour can be seen
  await game.tap(/^Me$/);
  await expect(at(game, 'hung')).toBeVisible();
  await game.do((g) => g.stage(undefined, true));
  await game.picture('podium-me', { also: ['small'], languages: ['en'] });
  await game.tap('Globes');
  await game.tap('Berry Glass');
  await game.do((g) => g.stage(undefined, true));
  await game.picture('podium-glass', { also: ['small'], languages: ['en'] });
});


test.beforeEach(async ({ game }) => loseSizes(game));
import { loseSizes } from './support/sizes.ts';
