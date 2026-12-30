/** The page of a friend and its Glow-Up in the hands of five people: one who drums, one in a hurry, tired eyes, one who listens, and a family without network. */
import type { Creature, PlayerState } from '@game/core';
import { largeLetters } from './support/evening.ts';
import { complaints } from './support/friendly.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { listen } from './support/voice.ts';

const RICH = { wallet: { thread: 9_000, buttons: 9_000 } };
const BAG = { bag: { marshmallow: 2, 'cheese-moon': 1, popcorn: 12, blueberry: 1, 'warm-milk': 3, 'rice-ball': 2 } };

/** Moves somebody in and opens its page. */
async function visit(
  game: Game,
  speciesId: string,
  creature: Partial<Creature> = {},
  player: Partial<PlayerState> = {},
): Promise<string> {
  const uid = await game.do(
    (g, { speciesId, creature, player }) => {
      const uid = `${speciesId}-0`;
      g.stores.game.setState((state) => {
        const [model] = Object.values(state.player.creatures);
        const one = { ...model!, uid, speciesId, love: 0, level: 1, prismatic: false, favourite: false, ...creature };
        const album = { ...state.player.album, [speciesId]: { seen: 1, purified: 1, prismatic: 0 } };
        const creatures = { ...state.player.creatures, [uid]: one };
        return { player: { ...state.player, team: [], buddy: null, ...player, album, creatures } };
      });
      g.nav.push('creature', { uid });
      return uid;
    },
    { speciesId, creature, player },
  );
  await game.at('creature');
  await game.settled();
  return uid;
}
const open = (game: Game, options: OpenOptions = {}): Promise<void> =>
  game.open({ age: 'little', at: '2026-05-25T15:00', ...options });
const friend = (game: Game, uid: string): Promise<Creature | undefined> =>
  game.do((g, id) => g.state().player.creatures[id], uid);
const toy = (game: Game, id: string) => game.page.getByTestId(id).last();
/**
 * A small finger on one place of the glass, again and again, whatever lies below it. It lives inside the page: from outside, three taps
 * take so long on a slow machine that the button has rested in between, and then the next level is right.
 */
async function drum(game: Game, id: string, times: number, pause = 90): Promise<void> {
  const box = (await toy(game, id).boundingBox())!;
  await game.page.evaluate(
    async ([x, y, times, pause]) => {
      for (let i = 0; i < times; i++) {
        const below = document.elementFromPoint(x, y);
        (below?.closest<HTMLElement>('button, [role="button"], [tabindex]') ?? (below as HTMLElement | null))?.click();
        await new Promise((then) => setTimeout(then, pause));
      }
    },
    [box.x + box.width / 2, box.y + box.height / 2, times, pause] as const,
  );
}
/** Fingers in the same moment, before the screen has changed. */
const together = (game: Game, ...ids: string[]): Promise<void> =>
  game.page.evaluate((all) => {
    const toys = all.map((id) => [...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)].at(-1)!);
    for (const one of toys) one.click();
  }, ids);

test('drumming on the page: one level at a time, three treats, and everything answers', async ({ game }) => {
  await open(game);
  const uid = await visit(game, 'soxolo', {}, { ...RICH, ...BAG });
  for (const pause of [0, 90]) {
    const { level } = (await friend(game, uid))!;
    await drum(game, 'level-up', 3, pause);
    expect((await friend(game, uid))!.level, `three taps, ${pause} ms apart`).toBe(level + 1);
    await game.page.waitForTimeout(1_200);
  }
  await drum(game, 'treat-popcorn', 6, 60);
  expect((await friend(game, uid))!.fedCount).toBe(3);
  expect((await game.state()).player.bag).toMatchObject({ popcorn: 9, marshmallow: 2 });
  await expect(game.text('Full and happy.')).toBeVisible();

  // a friend who is full still likes to be noticed
  const ticks = (): Promise<number> => game.do((g) => g.diary().sounds.length);
  const before = await ticks();
  await toy(game, 'treats-resting').click({ force: true });
  await expect.poll(ticks).toBeGreaterThan(before);
  const then = await ticks();
  const middle = (await toy(game, 'creature-middle').boundingBox())!;
  await game.page.mouse.click(middle.x + middle.width / 2, middle.y + middle.height / 2);
  await expect.poll(ticks).toBeGreaterThan(then);
  await together(game, 'buddy', 'team', 'trick', 'more');
  await expect(toy(game, 'more-tray')).toBeVisible();
  expect((await game.state()).player).toMatchObject({ buddy: uid, team: [uid] });
});

test('drumming through a Glow-Up: the great moment is not swept away', async ({ game }) => {
  await open(game);
  const uid = await visit(game, 'soxolo', { love: 300 }, { wallet: { thread: 300, buttons: 300 } });
  await toy(game, 'glow-up').click();
  await game.at('glowUp');
  await expect(toy(game, 'glow-start')).toBeVisible();
  const hello = toy(game, 'glow-hello');
  await toy(game, 'glow-start').click();
  // finger and watch live inside the page: from outside one touch takes longer on a busy machine than the moment that is measured. The watch looks
  // once in every picture, because what counts is what somebody could see, and a page that is busy may hold its words for a second before it draws them
  const { words, button } = await game.page.evaluate(async () => {
    const shown = { words: 0, button: 0 };
    const touch = async (): Promise<void> => {
      const below = document.elementFromPoint(innerWidth / 2, innerHeight - 45);
      (below?.closest<HTMLElement>('button, [role="button"], [tabindex]') ?? (below as HTMLElement | null))?.click();
      await new Promise((then) => setTimeout(then, 60));
    };
    const isThere = (words: string): boolean =>
      [...document.querySelectorAll('div')].some((one) => !one.childElementCount && one.textContent.startsWith(words));
    const watch = (now: number): void => {
      if (!shown.words && isThere('Born ')) shown.words = now;
      if (document.querySelector('[data-testid="glow-hello"]')) shown.button = now;
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    for (const end = Date.now() + 45_000; Date.now() < end && !shown.button; ) await touch();
    for (let i = 0; i < 4; i++) await touch();
    return shown;
  });
  await game.at('glowUp');
  await expect(hello).toBeVisible();
  // the words were there for a while before anybody could touch them away
  expect(words).toBeGreaterThan(0);
  expect(button - words).toBeGreaterThan(600);
  await hello.click();
  await game.at('creature');
  expect(await friend(game, uid)).toMatchObject({ speciesId: 'sockrates', level: 1 });
});

test('back in the middle of everything', async ({ game }) => {
  await open(game);
  const uid = await visit(game, 'soxolo', { love: 40 }, { ...RICH, ...BAG });
  const again = async (): Promise<void> => {
    await game.at('globe');
    await game.do((g, id) => g.nav.push('creature', { uid: id }), uid);
    await game.at('creature');
    await game.settled(500);
  };
  // while a treat is on its way
  await toy(game, 'treat-popcorn').click();
  await game.do((g) => g.nav.back());
  await again();
  await expect(game.page.getByTestId('carried')).toHaveCount(0);
  // with a treat in the hand
  const box = (await toy(game, 'treat-popcorn').boundingBox())!;
  await game.page.mouse.move(box.x + 30, box.y + 30);
  await game.page.mouse.down();
  await game.page.mouse.move(box.x + 32, box.y - 120, { steps: 6 });
  await expect(game.page.getByTestId('carried')).toHaveCount(1);
  await game.do((g) => g.nav.back());
  await game.page.waitForTimeout(400);
  await game.page.mouse.up();
  await again();
  await expect(game.page.getByTestId('carried')).toHaveCount(0);
  // a sheet on its way in, and at once out again
  for (const sheet of ['more', 'next-form']) {
    await toy(game, sheet).click();
    await game.do((g) => g.nav.back());
    await game.settled();
    await expect(game.page.getByTestId('tray-creature')).toHaveCount(0);
    await game.at('creature');
  }
  // a photo and a page of the album lead back to the friend
  for (const [row, screen] of [
    ['more-photo', 'photo'],
    ['more-page', 'species'],
  ] as const) {
    await toy(game, 'more').click();
    await toy(game, row).click();
    await game.at(screen);
    await game.settled();
    await game.do((g) => g.nav.back());
    await game.at('creature');
  }
});

test('in a hurry: a treat, a level, buddy, team and a name in one breath', async ({ game }) => {
  await open(game, { age: 'kid', size: 'wide' });
  const uid = await visit(game, 'soxolo', { love: 290 }, { ...RICH, ...BAG });
  await toy(game, 'treat-cheese-moon').click();
  await toy(game, 'level-up').click();
  await toy(game, 'buddy').click();
  await toy(game, 'team').click();
  await toy(game, 'more').click();
  await toy(game, 'more-name').click();
  for (let i = 0; i < 5; i++) await toy(game, 'dice').click();
  const called = await toy(game, 'called').innerText();
  await toy(game, 'keep-name').click();
  expect(await friend(game, uid)).toMatchObject({ level: 2, fedCount: 1, nickname: called });
  await game.settled();
  await toy(game, 'more-tray').getByRole('button').first().click();
  await expect(game.page.getByTestId('tray-creature')).toHaveCount(0);
  await expect(toy(game, 'glow-up')).toBeVisible();
});

test('tired eyes: the largest letters, big buttons, calm, on a small phone', async ({ game }) => {
  await open(game, { size: 'small' });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true }));
  const uid = await visit(game, 'soxolo', { love: 300 }, { ...RICH, ...BAG });
  const wrong: string[] = [];
  const look = async (name: string): Promise<void> => {
    await game.settled();
    await largeLetters(game);
    await game.page.waitForTimeout(250);
    await game.page.screenshot({ path: `.shots/creature-people/large-${name}.png` });
    wrong.push(...(await complaints(game.page)).map((one) => `${name}: ${one}`));
  };
  await look('page');
  for (const [open, name] of [
    ['next-form', 'card'],
    ['more', 'more'],
  ] as const) {
    await toy(game, open).click();
    await look(name);
    await game.do((g) => g.nav.back());
    await game.settled();
  }
  await toy(game, 'more').click();
  await toy(game, 'more-name').click();
  await look('names');
  await game.do((g) => g.nav.back());
  await game.settled();
  await game.do((g) => g.nav.back());
  await game.settled();
  await toy(game, 'glow-up').click();
  await game.at('glowUp');
  await look('before');
  await toy(game, 'glow-start').click();
  await expect(toy(game, 'glow-hello')).toBeVisible({ timeout: 12_000 });
  await look('hello');
  expect((await friend(game, uid))!.speciesId).toBe('sockrates');
  expect(wrong).toEqual([]);
});

test('by ear: every sheet in the order in which it is read', async ({ game }) => {
  const spoken = await listen(game);
  await open(game);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true, leftHanded: true }));
  await visit(game, 'zucchinini', { love: 300, sinceGlowUp: 420 }, { ...RICH, ...BAG });
  const heard = (id: string, order: string): Promise<void> => expect(toy(game, id)).toMatchAriaSnapshot(order);
  await heard(
    'screen-creature',
    `
    - button "Back"
    - heading "Zucchinini" [level=1]
    - button "More"
    - text: Level 1
    - img "2 of 5 hearts"
    - button "What it can grow into"
    - 'button "Its trick: Baby Photo"'
    - button "Make it your buddy"
    - button "Put it on your team"
    - img "0 of 3 treats eaten today"
    - list "Something tasty?":
      - button "Cheese Moon, 1 in the bag. Its favourite"
      - button "Marshmallow, 2 in the bag"
    - button "To level 2, 20 thread and 30 buttons"
    `,
  );
  await toy(game, 'next-form').click();
  await game.settled();
  await heard(
    'tray-creature',
    `
    - heading "Glow-Up" [level=1]
    - text: 1 km side by side It counts while it is your buddy.
    - progressbar "420 m of 1 km"
    - text: 2 hearts Treats and walks as your buddy fill them.
    - img "It is there"
    - button "Make it your buddy"
    `,
  );
  // the grip and the cross; the ground behind the sheet is silent
  await expect(toy(game, 'tray-creature').getByRole('button', { name: 'Close' })).toHaveCount(2);
  await game.do((g) => g.nav.back());
  await game.settled();
  await toy(game, 'more').click();
  await game.settled();
  await heard(
    'tray-creature',
    `
    - heading "More about Zucchinini" [level=1]
    - button "Its name. Zucchinini"
    - switch "Close to my heart"
    - button "Take a picture"
    - button "Its album page. Zucchinini"
    `,
  );
  await game.do((g) => g.nav.reset('globe'));
  await visit(game, 'pieceful', { love: 300 }, RICH);
  await toy(game, 'glow-up').click();
  await game.at('glowUp');
  await game.settled();
  await heard(
    'screen-glowUp',
    `
    - button "Back"
    - heading "Ready, Pieceful?" [level=1]
    - text: "Two thumbs: yours and somebody you love."
    - switch "And one more"
    - switch "One thumb"
    - button "Not now"
    `,
  );
  await game.hold(['One thumb', 'And one more'], 1_500);
  await expect(toy(game, 'glow-hello')).toBeVisible({ timeout: 12_000 });
  await heard(
    'screen-glowUp',
    `
    - heading "Jigsawyer" [level=1]
    - button "Hello, Jigsawyer!"
    `,
  );
  // whoever cannot read is told the one thing that is missing, what to do with the thumbs, and who came out of the light
  const lines = (await spoken()).filter((one) => one !== null);
  expect(lines).toEqual([
    '1\u00a0km side by side. It counts while it is your buddy.',
    'Two thumbs: yours and somebody you love.',
    'One thumb is there. Now the other one!',
    'Hold on, both of you...',
    expect.stringMatching(/^Jigsawyer\. Born when everyone/),
  ]);
});

test('a Spanish family without network', async ({ game }) => {
  await open(game, { size: 'small' });
  await game.do((g) => {
    g.stores.device.getState().change({ locale: 'es' });
    g.offline(true);
  });
  const uid = await visit(game, 'soxolo', { love: 299 }, { ...RICH, ...BAG });
  await toy(game, 'treat-popcorn').click();
  await expect(toy(game, 'glow-up')).toBeVisible();
  await game.tap(/Al nivel 2|nivel 2/);
  await toy(game, 'glow-up').click();
  await game.at('glowUp');
  await toy(game, 'glow-start').click();
  await toy(game, 'glow-hello').click({ timeout: 12_000 });
  expect(await friend(game, uid)).toMatchObject({ speciesId: 'sockrates', level: 2 });
});

test('somebody who has everything, and the longest names', async ({ game }) => {
  await open(game);
  const bag = await game.do((g) =>
    Object.fromEntries(
      g.stores.game
        .getState()
        .content.items.filter(({ kind }) => kind === 'treat')
        .map(({ id }) => [id, 120]),
    ),
  );
  const lots = { bag, wallet: { thread: 24_860, buttons: 61_206 }, level: 40 };
  await visit(game, 'drippopotamus', { love: 1_100, level: 29, prismatic: true }, lots);
  await game.picture('everything', { also: ['small', 'tablet'] });
  await game.do((g) => g.nav.reset('globe'));
  await visit(game, 'soxolo', { love: 1_100, level: 29, nickname: 'Capitán Siesta' }, lots);
  await game.picture('long-name', { also: ['small'] });
  await game.page.setViewportSize({ width: 375, height: 667 });
  await game.settled();
  await game.page.screenshot({ path: '.shots/creature-people/middle-phone.png' });
  await game.page.setViewportSize(SIZES.phone);
  await toy(game, 'glow-up').click();
  await game.at('glowUp');
  await game.picture('long-name-before', { also: ['small'] });
  await toy(game, 'glow-start').click();
  await expect(toy(game, 'glow-hello')).toBeVisible({ timeout: 12_000 });
  await game.picture('long-name-hello', { also: ['small'] });
  await game.do((g) => g.nav.reset('globe'));
  const wordy = await game.do((g) => {
    const { species, speciesById } = g.stores.game.getState().content;
    const words = (id: string): number => speciesById.get(id)!.moment.length;
    return species
      .filter(({ glowUp }) => glowUp && !glowUp.when && !glowUp.item)
      .sort((a, b) => words(b.glowUp!.to) - words(a.glowUp!.to))[0]!.id;
  });
  await visit(game, wordy, { love: 1_100 }, lots);
  await toy(game, 'glow-up').click();
  await toy(game, 'glow-start').click();
  await expect(toy(game, 'glow-hello')).toBeVisible({ timeout: 12_000 });
  await game.picture('long-moment', { also: ['small'] });
});
