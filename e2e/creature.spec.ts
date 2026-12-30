/** The page of one friend: treats, levels, its name, buddy and team, saying goodbye, and the Glow-Up. */
import type { Creature, PlayerState } from '@game/core';
import { largeLetters } from './support/evening.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { fingers } from './support/slide.ts';
import { listen } from './support/voice.ts';

const NOON = '2026-05-25T15:00';
const ALL_SIZES = { also: ['small', 'tablet'] as Array<'small' | 'tablet'> };
/** Points of friendship for so many full hearts. */
const HEARTS = [0, 60, 300, 520, 780, 1_100] as const;

interface Setting {
  speciesId: string;
  creature?: Partial<Creature>;
  player?: Partial<PlayerState>;
  /** More friends, in the order in which they came. */
  others?: string[];
}
/** Gives this friend and opens its page. A state that takes weeks is written into the store. */
async function visit(game: Game, { speciesId, creature = {}, player = {}, others = [] }: Setting): Promise<string> {
  const uid = await game.do(
    (g, { speciesId, creature, player, others }) => {
      const uids = [speciesId, ...others].map((id, i) => `${id}-${i}`);
      const uid = uids[0]!;
      // written, not given: gifts are announced with notes, and those would lie over the pictures
      g.stores.game.setState((state) => {
        const [model] = Object.values(state.player.creatures);
        const creatures = { ...state.player.creatures };
        const album = { ...state.player.album };
        for (const [i, id] of [speciesId, ...others].entries()) {
          creatures[uids[i]!] = { ...model!, uid: uids[i]!, speciesId: id, prismatic: false, favourite: false };
          album[id] ??= { seen: 1, purified: 1, prismatic: 0 };
        }
        creatures[uid] = { ...creatures[uid]!, love: 0, level: 1, nickname: undefined, ...creature };
        return { player: { ...state.player, team: [], buddy: null, ...player, album, creatures } };
      });
      g.nav.push('creature', { uid });
      return uid;
    },
    { speciesId, creature, player, others },
  );
  await game.at('creature');
  return uid;
}
const friend = (game: Game, uid: string): Promise<Creature | undefined> =>
  game.do((g, id) => g.state().player.creatures[id], uid);
const start = async (game: Game, setting: Setting, options: OpenOptions = {}): Promise<string> => {
  await game.open({ age: 'little', at: NOON, ...options });
  return visit(game, setting);
};
const RICH = { wallet: { thread: 900, buttons: 900 } };
const BAG = { bag: { marshmallow: 2, 'cheese-moon': 1, popcorn: 12, blueberry: 1, 'warm-milk': 3, 'rice-ball': 2 } };

/** Pulls something with one finger from its middle to another place, slowly enough to be a pull. */
async function drag(game: Game, testId: string, to: { x: number; y: number }): Promise<void> {
  const box = (await game.page.getByTestId(testId).boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await game.page.mouse.move(from.x, from.y);
  await game.page.mouse.down();
  await game.page.mouse.move(from.x + 2, from.y - 20, { steps: 4 });
  await game.page.mouse.move(to.x, to.y, { steps: 8 });
  await expect(game.page.getByTestId('carried')).toHaveCount(1);
  await game.page.mouse.up();
}
const middle = async (game: Game): Promise<{ x: number; y: number; height: number }> => {
  const box = (await game.page.getByTestId('creature-middle').last().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height };
};

test('three treats: by touch, by hand to its mouth, and then it is full and happy', async ({ game }) => {
  const uid = await start(game, { speciesId: 'soxolo', creature: { love: 50 }, player: { ...BAG, ...RICH } });
  await game.picture('hungry-for-nothing', ALL_SIZES);
  // the favourite lies in front
  await expect(game.page.getByTestId('treats').getByRole('button').first()).toHaveAccessibleName(
    /Cheese Moon.*favourite/,
  );

  await game.tap(/Cheese Moon/);
  await expect.poll(async () => (await friend(game, uid))!.fedCount).toBe(1);
  expect((await friend(game, uid))!.love).toBe(75);
  await expect(game.page.getByRole('img', { name: '1 of 5 hearts' })).toBeVisible();

  // let go beside it: the treat goes back
  await drag(game, 'treat-popcorn', { x: 20, y: 200 });
  await game.settled();
  expect((await friend(game, uid))!.fedCount).toBe(1);
  // already at its mouth, and then the phone shows something else and takes the finger away
  const popcorn = game.page.getByTestId('treat-popcorn');
  const mouth = await middle(game);
  const from = (await popcorn.boundingBox())!;
  const [right, down] = [mouth.x - from.x - from.width / 2, mouth.y - from.y - from.height / 2];
  await fingers(popcorn, [
    [1, 'down', 0, 0],
    [1, 'move', 0, -20],
    [1, 'move', right, down],
    [1, 'cancel', right, down],
  ]);
  await game.settled();
  expect((await friend(game, uid))!.fedCount, 'nobody has given it').toBe(1);
  await drag(game, 'treat-popcorn', await middle(game));
  await expect.poll(async () => (await friend(game, uid))!.fedCount).toBe(2);
  expect((await game.state()).player.bag.popcorn).toBe(11);

  await game.tap(/^Marshmallow/);
  await expect(game.text('Full and happy.')).toBeVisible();
  await expect(game.page.getByRole('img', { name: '3 of 3 treats eaten today' })).toBeVisible();
  await expect(game.control(/^Popcorn/)).toHaveCount(0);
  await game.settled(3_000);
  await game.picture('full', ALL_SIZES);
  // a new day begins while the page is open
  await game.do((g) => g.setTime('2026-05-26T08:00'));
  await expect(game.control(/^Popcorn/)).toBeVisible({ timeout: 20_000 });
});

test('nothing in the bag, and a friend with five full hearts', async ({ game }) => {
  const uid = await start(game, { speciesId: 'soxolo', player: { bag: {} } });
  await game.picture('no-treats', ALL_SIZES);
  await game.do(
    (g, { uid, love }) =>
      g.stores.game.setState(({ player }) => ({
        player: {
          ...player,
          bag: { marshmallow: 2 },
          creatures: { ...player.creatures, [uid]: { ...player.creatures[uid]!, love } },
        },
      })),
    { uid, love: HEARTS[5] },
  );
  await game.picture('all-hearts', ALL_SIZES);
  await game.tap(/^Marshmallow/);
  await expect.poll(async () => (await friend(game, uid))!.fedCount).toBe(1);
});

test('the friend keeps its room on the smallest phone, in every state of the page', async ({ game }) => {
  await start(game, { speciesId: 'pieceful', player: { ...BAG, ...RICH } }, { size: 'small' });
  await game.settled();
  expect((await middle(game)).height).toBeGreaterThanOrEqual(160);
  await visit(game, { speciesId: 'soxolo', creature: { love: HEARTS[2] }, player: { ...BAG, ...RICH } });
  await game.settled();
  expect((await middle(game)).height).toBeGreaterThanOrEqual(160);
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({ player: { ...player, wallet: { thread: 0, buttons: 0 } } })),
  );
  await game.settled();
  expect((await middle(game)).height).toBeGreaterThanOrEqual(160);
});

test('a level, and every reason why the next one waits', async ({ game }) => {
  const uid = await start(game, { speciesId: 'yawnder', creature: { level: 5 }, player: RICH });
  await game.tap(/^To level 6/);
  await expect(game.page.getByTestId('level')).toHaveText('Level 6');
  expect((await friend(game, uid))!.level).toBe(6);
  await game.settled(1_500);
  await game.picture('level-up', ALL_SIZES);

  const put = (level: number, wallet: { thread: number; buttons: number }, keeper = 1): Promise<void> =>
    game.do(
      (g, { uid, level, wallet, keeper }) =>
        g.stores.game.setState(({ player }) => ({
          player: {
            ...player,
            wallet,
            level: keeper,
            creatures: { ...player.creatures, [uid]: { ...player.creatures[uid]!, level } },
          },
        })),
      { uid, level, wallet, keeper },
    );
  await put(9, RICH.wallet);
  await expect(game.text('It grows on when you are keeper level 3.')).toBeVisible();
  await expect(game.page.getByTestId('level-up')).toHaveCount(0);
  await game.picture('waits-for-keeper', ALL_SIZES);
  await put(5, { thread: 110, buttons: 900 });
  await expect(game.text('30 more thread. Every Brumigo you help brings some.')).toBeVisible();
  await game.picture('waits-for-thread-only', ALL_SIZES);
  await put(5, { thread: 900, buttons: 197 });
  await expect(game.text(/^1 more button\./)).toBeVisible();
  await game.picture('waits-for-one-button', ALL_SIZES);
  await put(5, { thread: 0, buttons: 0 });
  await game.picture('waits-for-thread', ALL_SIZES);
  await put(30, RICH.wallet, 40);
  await expect(game.text('It cannot shine any brighter.')).toBeVisible();
  await game.picture('top-level', ALL_SIZES);
});

test('the cards: what every kind of Glow-Up asks for', async ({ game }) => {
  await start(game, { speciesId: 'soxolo', creature: { love: 70 }, player: { wallet: { thread: 45, buttons: 0 } } });
  const card = async (name: string): Promise<void> => {
    await game.page.getByTestId('next-form').last().click();
    await expect(game.page.getByTestId('glow-card').last()).toBeVisible();
    await game.picture(name, ALL_SIZES);
  };
  await card('card-hearts-and-thread');
  await expect(game.text('45 of 120')).toBeVisible();
  await expect(game.page.getByRole('img', { name: 'Somebody you will meet one day' }).last()).toBeVisible();

  for (const [speciesId, picture, kind] of [
    ['escargogo', 'card-evening', 'night'],
    ['mudumpling', 'card-keepsake', 'item'],
    ['zucchinini', 'card-walk', 'walked1km'],
    ['pieceful', 'card-for-two', 'together'],
  ] as const) {
    await game.do((g) => g.nav.reset('globe'));
    await visit(game, {
      speciesId,
      creature: { love: HEARTS[2], sinceGlowUp: 420 },
      player: { ...RICH, buddy: null, team: [] },
    });
    await card(picture);
    await expect(game.page.getByTestId(`need-${kind}`).last()).toBeVisible();
    if (speciesId === 'zucchinini') {
      await game.tap('Make it your buddy');
      await expect(game.page.getByTestId('glow-card-buddy')).toHaveCount(0);
      expect((await game.state()).player.buddy).toBeTruthy();
    }
  }
  // by daylight, seen in the evening
  await game.do(async (g) => {
    g.nav.reset('globe');
    await g.setTime('2026-05-25T18:00');
  });
  const early = await game.do(
    (g) => g.state().player && g.stores.game.getState().content.species.find((one) => one.glowUp?.when === 'day')!.id,
  );
  await visit(game, { speciesId: early, creature: { love: HEARTS[2] }, player: RICH });
  await card('card-day');

  await game.do((g) => g.nav.reset('globe'));
  await visit(game, { speciesId: 'yawnder' });
  await card('card-exactly-right');
  await expect(game.text('Exactly right as it is')).toBeVisible();
});

test('Soxolo grows up, and its page is another one afterwards', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: NOON });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  const uid = await visit(game, {
    speciesId: 'soxolo',
    creature: { love: HEARTS[2], nickname: 'Biscuit' },
    player: { ...BAG, wallet: { thread: 300, buttons: 300 } },
  });
  await game.picture('ready', ALL_SIZES);
  await game.page.getByTestId('next-form').click();
  await game.picture('card-ready', ALL_SIZES);
  await game.page.getByTestId('glow-card-go').click();
  await game.at('glowUp');
  await game.picture('glow-before', ALL_SIZES);
  // nobody has to
  await game.tap('Not now');
  await game.at('creature');
  expect((await friend(game, uid))!.speciesId).toBe('soxolo');

  await game.page.getByTestId('glow-up').last().click();
  await game.at('glowUp');
  await game.page.getByTestId('glow-start').last().click();
  // the light cannot be left, and nothing is lost if the phone goes out now
  await game.do((g) => g.nav.back());
  await game.page.waitForTimeout(400);
  expect((await game.state()).screen).toBe('glowUp');
  expect((await friend(game, uid))!.speciesId).toBe('sockrates');
  await expect(game.control('Hello, Biscuit!')).toBeVisible({ timeout: 12_000 });
  await expect(game.text('A new page')).toBeVisible();
  expect((await game.state()).player.wallet.thread).toBe(180);
  await game.picture('glow-hello', ALL_SIZES);
  expect((await spoken()).some((line) => line?.startsWith('Sockrates.'))).toBe(true);
  await game.tap('Hello, Biscuit!');
  await game.at('creature');
  await game.settled();
  await expect(game.page.getByTestId('trick')).not.toHaveAccessibleName(/Sock Slide/);
  await game.picture('grown');
});

test('Pieceful grows up with two thumbs, and with two touches for big buttons', async ({ game }) => {
  const setting: Setting = { speciesId: 'pieceful', creature: { love: HEARTS[2] }, player: RICH };
  const uid = await start(game, setting);
  await game.page.getByTestId('glow-up').last().click();
  await game.at('glowUp');
  await game.picture('two-thumbs', ALL_SIZES);
  // too short
  await game.hold(['One thumb', 'And one more'], 300);
  await game.page.waitForTimeout(1_200);
  expect((await friend(game, uid))!.speciesId).toBe('pieceful');
  await game.hold(['One thumb', 'And one more'], 1_500);
  await expect.poll(async () => (await friend(game, uid))!.speciesId).toBe('jigsawyer');
  await game.page.getByTestId('glow-hello').click({ timeout: 12_000 });
  await game.at('creature');

  await game.do((g) => g.nav.reset('globe'));
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true, leftHanded: true }));
  const second = await visit(game, { ...setting, player: { ...BAG, ...RICH } });
  await game.picture('left-handed');
  // one touch each: nothing has to be pulled or held
  await game.tap(/^Marshmallow/);
  await expect.poll(async () => (await friend(game, second))!.fedCount).toBe(1);
  await game.tap(/^To level 2/);
  expect((await friend(game, second))!.level).toBe(2);
  await game.page.getByTestId('glow-up').last().click();
  await game.tap('One thumb');
  await expect(game.text('One thumb is there. Now the other one!')).toBeVisible();
  await game.picture('one-thumb', { also: ['small'] });
  await game.tap('And one more');
  await expect(game.page.getByTestId('glow-hello')).toBeVisible({ timeout: 12_000 });
  expect((await friend(game, second))!.speciesId).toBe('jigsawyer');
  // the page was there already
  await expect(game.text('A new page')).toHaveCount(0);
});

test('the clock strikes five while somebody is still thinking', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-25T16:58' });
  const early = await game.do(
    (g) => g.stores.game.getState().content.species.find((one) => one.glowUp?.when === 'day')!.id,
  );
  const lines = { en: 'Not yet. Everything in its own time.', es: 'Todavía no. Cada cosa a su tiempo.' };
  for (const [i, [language, size]] of (
    [
      ['en', 'phone'],
      ['es', 'phone'],
      ['en', 'small'],
      ['es', 'small'],
      ['en', 'tablet'],
      ['es', 'tablet'],
    ] as const
  ).entries()) {
    await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
    await game.page.setViewportSize(SIZES[size]);
    await game.do((g, at) => g.setTime(at), `2026-05-${25 + i}T16:58`);
    const uid = await visit(game, { speciesId: early, creature: { love: HEARTS[2] }, player: RICH });
    await expect(game.page.getByTestId('glow-up').last()).toBeVisible({ timeout: 20_000 });
    await game.page.getByTestId('glow-up').last().click();
    await game.at('glowUp');
    await game.do((g) => g.setTime('17:01'));
    await game.page.getByTestId('glow-start').last().click();
    await game.at('creature');
    await expect(game.text(lines[language])).toBeVisible();
    await game.page.waitForTimeout(600);
    await game.page.screenshot({ path: `.shots/creature/too-late.${size}.${language}.png` });
    expect((await friend(game, uid))!.speciesId).toBe(early);
    await expect(game.page.getByTestId('glow-up')).toHaveCount(0, { timeout: 20_000 });
    await game.do((g) => g.nav.reset('globe'));
  }
});

test('a name: heard, thrown with the dice, kept, and given back', async ({ game }) => {
  const spoken = await listen(game);
  const uid = await start(game, { speciesId: 'soxolo', others: ['snoozle'] });
  await game.page.getByTestId('more').click();
  await game.picture('more', ALL_SIZES);
  await game.page.getByTestId('more-name').click();
  await game.picture('names', ALL_SIZES);
  await game.tap('Noodle');
  await expect(game.page.getByTestId('called')).toHaveText('Noodle');
  expect((await spoken()).at(-1)).toBe('Noodle');
  await game.page.getByTestId('dice').click();
  await expect(game.page.getByTestId('called')).not.toHaveText('Noodle');
  await game.tap('Biscuit');
  await game.page.getByTestId('keep-name').click();
  expect((await friend(game, uid))!.nickname).toBe('Biscuit');
  await expect(game.page.getByTestId('name-tray')).toHaveCount(0);

  await game.page.getByTestId('more-name').click();
  await game.tap(/^Soxolo\. Its own name/);
  await game.page.getByTestId('keep-name').click();
  expect((await friend(game, uid))!.nickname).toBeUndefined();
});

test('buddy and team, and somebody takes a break for the fourth', async ({ game }) => {
  const uid = await start(game, { speciesId: 'soxolo', others: ['snoozle', 'fortling', 'plumpo'] });
  await game.tap('Make it your buddy');
  expect((await game.state()).player.buddy).toBe(uid);
  await expect(game.text(/^A buddy walks beside you/)).toBeVisible();
  await game.picture('buddy', { also: ['small'] });
  await game.tap('It is your buddy. Let it stay at home');
  expect((await game.state()).player.buddy).toBeNull();
  await game.tap('Make it your buddy');
  await expect(game.text('Soxolo comes along on your walks.')).toBeVisible();

  await game.tap('Put it on your team');
  expect((await game.state()).player.team).toEqual([uid]);
  await game.tap(/^It is on your team/);
  expect((await game.state()).player.team).toEqual([]);

  const others = await game.do((g, me) => {
    const team = Object.keys(g.state().player.creatures)
      .filter((one) => one !== me)
      .slice(-3);
    g.stores.game.setState(({ player }) => ({ player: { ...player, team } }));
    return team;
  }, uid);
  await game.tap('Put it on your team');
  await game.picture('who-takes-a-break', ALL_SIZES);
  await game.page.getByTestId(`swap-${others[1]}`).click();
  expect((await game.state()).player.team).toEqual([others[0], uid, others[2]]);
  await expect(game.page.getByTestId('break-tray')).toHaveCount(0);
});

test('sending somebody home: every reason to stay, then a kind goodbye', async ({ game }) => {
  const uid = await start(game, { speciesId: 'soxolo', creature: { level: 4 }, others: ['snoozle'] });
  await game.page.getByTestId('more').click();
  await expect(game.text('To the garden of memories')).toBeVisible();
  await game.control('Close to my heart').click();
  await expect(game.text('It is close to your heart, so it stays.')).toBeVisible();
  await game.picture('stays', ALL_SIZES);
  await game.control('Close to my heart').click();
  for (const [patch, line] of [
    [{ buddy: uid }, 'Your buddy stays with you.'],
    [{ buddy: null, team: [uid] }, 'It is on your team, so it stays.'],
  ] as const) {
    await game.do(
      (g, change) => g.stores.game.setState(({ player }) => ({ player: { ...player, ...change } as typeof player })),
      patch,
    );
    await expect(game.text(line)).toBeVisible();
    await expect(game.control(/^Send home/)).toHaveCount(0);
    await game.picture(`stays-${patch.buddy ? 'buddy' : 'team'}`, ALL_SIZES);
  }
  await game.do((g) => g.stores.game.setState(({ player }) => ({ player: { ...player, team: [] } })));
  await game.tap(/^Send home/);
  await expect(game.text(/You get 24 thread\./)).toBeVisible();
  await game.picture('goodbye', ALL_SIZES);
  await game.tap('Not now');
  expect(await friend(game, uid)).toBeTruthy();
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.tap(/^Mandarlo a casa/);
  await game.settled();
  await game.page.screenshot({ path: '.shots/creature/goodbye-spanish.png' });
  await game.tap('Ahora no');
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  await game.tap(/^Send home/);
  await game.page.getByTestId('dialog-yes').click();
  await game.at('globe');
  expect(await friend(game, uid)).toBeUndefined();
  await expect(game.text('Soxolo has moved into the garden of memories.')).toBeVisible();
});

test('the last friend stays, and somebody who is gone leads to the garden', async ({ game }) => {
  await game.open({ age: 'kid', at: NOON });
  await game.do((g) => {
    g.give([{ type: 'creature', speciesId: 'soxolo' }]);
    const { player } = g.state();
    const one = Object.values(player.creatures).find(({ speciesId }) => speciesId === 'soxolo')!;
    g.stores.game.setState({ player: { ...player, creatures: { [one.uid]: one }, team: [], buddy: null } });
    g.nav.push('creature', { uid: one.uid });
  });
  await game.page.getByTestId('more').click();
  await expect(game.text('Somebody has to stay with you.')).toBeVisible();
  await game.picture('stays-last', ALL_SIZES);
  await game.do((g) => g.nav.reset('globe'));
  for (const screen of ['creature', 'glowUp'] as const) {
    await game.do((g, id) => g.nav.push(id, { uid: 'nobody' }), screen);
    await game.at(screen);
    await expect(game.text('It lives somewhere else now')).toBeVisible();
  }
  await game.picture('gone', ALL_SIZES);
  await game.page.getByTestId('creature-gone').last().getByRole('button').last().click();
  await expect.poll(async () => (await game.state()).screen).not.toBe('glowUp');
});

test('a door in the album leads to the friend, and back', async ({ game }) => {
  const uid = await start(game, { speciesId: 'soxolo', creature: { nickname: 'Biscuit', level: 6 } });
  await game.do((g) => g.nav.reset('album'));
  await game.do((g) => g.nav.push('species', { id: 'soxolo' }));
  const door = game.page.getByTestId(`own-${uid}`);
  await door.scrollIntoViewIfNeeded();
  await game.picture('lives-with-you', { also: ['small'] });
  await door.click();
  await game.at('creature');
  await expect(game.text('Biscuit')).toBeVisible();
  await game.tap('Back');
  await game.at('species');
});

test('large letters', async ({ game }) => {
  await start(
    game,
    { speciesId: 'soxolo', creature: { love: HEARTS[2] }, player: { ...BAG, ...RICH } },
    { size: 'small' },
  );
  await game.settled();
  await largeLetters(game);
  await game.settled();
  await game.page.screenshot({ path: '.shots/creature/large-letters.png' });
});

test.describe('with the 3D picture', () => {
  test('a friend on its podium, and the great moment', async ({ game }) => {
    test.setTimeout(300_000);
    await start(
      game,
      { speciesId: 'soxolo', creature: { love: HEARTS[2] }, player: { ...BAG, wallet: { thread: 300, buttons: 300 } } },
      { stage: true },
    );
    await game.picture('stage', { also: ['small', 'tablet'] });
    await game.page.getByTestId('trick').click();
    await game.page.waitForTimeout(700);
    await game.picture('stage-trick', { languages: ['en'] });
    await game.page.getByTestId('glow-up').last().click();
    await game.at('glowUp');
    await game.picture('stage-glow-before', { also: ['small'] });
    await game.page.getByTestId('glow-start').last().click();
    for (const [i, ms] of [600, 1_400, 1_400].entries()) {
      await game.page.waitForTimeout(ms);
      await game.page.screenshot({ path: `.shots/creature/stage-glow-${i}.png` });
    }
    await expect(game.page.getByTestId('glow-hello')).toBeVisible({ timeout: 60_000 });
    await game.picture('stage-glow-hello', { also: ['small', 'tablet'] });
  });
});
