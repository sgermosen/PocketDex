/**
 * An Android phone can lose the report of how large something became (docs/guides/ADD_A_SCREEN.md, section 15), and it never comes again. So nothing
 * may need it: every screen is laid beside the one of a phone that has never told a single size.
 *
 *   npm run e2e -- sizes                 all screens
 *   npm run e2e -- sizes -g "@album"     one of them
 *
 * Pictures of the phone that says nothing: .shots/sizes/<screen>.png
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, openAs } from './support/everybody.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import type { Thing } from './support/sizes.ts';
import { loseSizes, sameDice, tellOldSizes, thingsOn, unlike } from './support/sizes.ts';

test.describe.configure({ mode: 'parallel' });

const SHOTS = join(root, '.shots/sizes');

/** -g with the mark of a screen goes only there. */
function wanted(mine: readonly ScreenId[], title: string): ScreenId[] {
  // playwright.config.ts writes it down, because a test does not learn what -g has asked for
  const asked = new RegExp(process.env.E2E_ASKED ?? '');
  return mine.filter((id) => asked.test(`${title} @${id}`));
}

/** Longer than a walk to the campfire and than any page needs on a slow machine. */
const STEP_MINUTES = 6;
/** What lies on every screen, once everything has come to rest. */
async function visit(
  game: Game,
  screens: readonly ScreenId[],
  phone: OpenOptions,
  kind: string,
): Promise<Map<ScreenId, Thing[]>> {
  const seen = new Map<ScreenId, Thing[]>();
  await game.open(openAs(phone));
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  let pages = 0;
  await everywhere(game, screens, async (screen) => {
    // the glove comes after four seconds
    if (screen === 'welcome') await expect(game.text('Wake the light')).toBeVisible();
    await game.settled(900);
    await game.page.screenshot({ path: join(SHOTS, `${screen}${kind}.png`) });
    seen.set(screen, await thingsOn(game));
    // the campfire chooses by the minute what a walk is as long as, so every page begins at the same one on both phones. The game never lets its
    // clock run backwards: the steps are so wide that the slowest machine is not past the next one yet
    pages += 1;
    const at = new Date(Date.UTC(2026, 9, 30, 15, pages * STEP_MINUTES)).toISOString().slice(0, 16);
    await game.do((g, time) => g.setTime(time), at);
  });
  return seen;
}

/** Breathes, also in calm mode: no two pictures of it are alike. `by` = so many points. */
const MOVES: Partial<Record<ScreenId, { what: RegExp; by: number }>> = {
  encounter: { what: /· (Flaplet|Who could this be\?)$/, by: 16 },
};

const PARTS = 4;
for (const [who, phone, kind] of [
  ['', { size: 'phone' }, ''],
  [' with large letters on a small phone', { size: 'small', letters: 2 }, '.letters'],
] as const)
  for (let part = 0; part < PARTS; part++) {
    const mine = ALL_SCREENS.filter((_, i) => i % PARTS === part);
    test(`every screen is whole although the phone tells no size${who}, ${part + 1} of ${PARTS}`, {
      tag: mine.map((id) => `@${id}`),
    }, async ({ game }) => {
      test.setTimeout(420_000);
      mkdirSync(SHOTS, { recursive: true });
      const screens = wanted(mine, test.info().title);
      expect(screens, 'nothing would be looked at').not.toEqual([]);
      await sameDice(game);
      const told = await visit(game, screens, phone, `${kind}.told`);
      await loseSizes(game);
      const untold = await visit(game, screens, phone, kind);
      const wrong = [...told].flatMap(([screen, things]) =>
        unlike(things, untold.get(screen) ?? [], MOVES[screen]).map((what) => `${screen}, ${what}`),
      );
      expect(wrong).toEqual([]);
    });
  }

/** A phone that has never told a size, in front of this screen. */
async function openSilent(game: Game, screen: ScreenId): Promise<void> {
  await loseSizes(game);
  await game.open({ size: 'phone' });
  await game.do((g, id) => (g.nav.push as (screen: string) => void)(id), screen);
  await game.at(screen);
  await game.settled();
}

test('nothing was ever told: a slider can be moved, a shelf is full, and cards turn', async ({ game }) => {
  await openSilent(game, 'settings');
  const music = game.page.getByTestId('volume-music');
  const loud = (): Promise<number> => game.do((g) => g.stores.device.getState().settings.music);
  const { width, height } = (await music.boundingBox())!;
  await music.click({ position: { x: width - 4, y: height / 2 } });
  expect(await loud()).toBe(1);
  await music.click({ position: { x: 4, y: height / 2 } });
  expect(await loud()).toBe(0);
  await expect(music).toHaveAttribute('aria-valuenow', '0');

  await game.do((g) => g.nav.push('wardrobe'));
  await game.settled();
  const drawers = game.page.getByTestId('drawers').getByRole('tab');
  const last = drawers.last();
  expect(await drawers.count()).toBeGreaterThan(3);
  await expect(drawers.first()).toBeInViewport({ ratio: 1 });
  await last.scrollIntoViewIfNeeded();
  await last.click();
  await expect(last).toHaveAttribute('aria-selected', 'true');

  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  const cards = game.page.locator('[data-testid^="hear-"]');
  await expect(cards.first()).toBeInViewport({ ratio: 1 });
  await game.page.getByTestId('card-next').click();
  await expect(cards.nth(1)).toBeInViewport({ ratio: 1 });
  await expect(cards.first()).not.toBeInViewport();
  await game.picture('card', { languages: ['en'] });
});

test('cards that were still moving when another page opened stay where they were', async ({ game }) => {
  const { page } = game;
  await game.open({ size: 'phone' });
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.at('legal');
  await game.settled();
  const place = page.getByLabel(/^2 of \d+$/).filter({ visible: true });
  await expect(place).toHaveCount(0);
  await page.getByTestId('card-next').filter({ visible: true }).click();
  await game.do((g) => g.nav.push('legal', { text: 'privacy-notice' }));
  await game.settled();
  await game.do((g) => g.nav.back());
  await game.settled();
  await expect(place).toBeVisible();
});

test('a phone that is opened or closed in front of a card shows the same card in its new width', async ({ game }) => {
  await loseSizes(game);
  await game.open({ size: 'closed' });
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.at('legal');
  await game.settled();
  const cards = game.page.locator('[data-testid^="hear-"]').filter({ visible: true });
  const third = game.page.getByLabel(/^3 of \d+$/).filter({ visible: true });
  for (let i = 0; i < 2; i++) {
    await game.page.getByTestId('card-next').click();
    await game.settled();
  }
  await expect(third).toBeVisible();
  for (const size of ['book', 'closed'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.settled();
    await expect(third, size).toBeVisible();
    await expect(cards.nth(2), size).toBeInViewport({ ratio: 1 });
    await expect(cards.nth(1), size).not.toBeInViewport();
    await expect(cards.nth(3), size).not.toBeInViewport();
  }
});

test('a screen that slept while the phone was unfolded wakes up in the new size', async ({ game }) => {
  test.setTimeout(150_000);
  await openSilent(game, 'settings');
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  const wrong: string[] = [];
  for (const screen of ['wardrobe', 'album', 'settings', 'saga', 'photo', 'shop'] as const) {
    await game.page.setViewportSize(SIZES.closed);
    const open = async (): Promise<void> => {
      await game.do(({ nav }, id) => {
        nav.reset('globe');
        nav.push(id);
      }, screen);
      await game.settled(900);
    };
    await open();
    const inside = game.page.getByTestId(`screen-${screen}`).locator('> *');
    await expect(inside.first()).toBeVisible();
    await game.do((g) => g.nav.push('credits'));
    await game.settled();
    await expect(inside.first(), 'nobody sees it, so it sleeps').toBeHidden();
    await game.page.setViewportSize(SIZES.book);
    await game.settled();
    await game.do((g) => g.nav.back());
    await game.settled(900);
    const woken = await thingsOn(game);
    await game.page.screenshot({ path: join(SHOTS, `${screen}.woken.png`) });
    await open();
    wrong.push(...unlike(await thingsOn(game), woken).map((what) => `${screen}, ${what}`));
  }
  expect(wrong).toEqual([]);
});

test('a card deep inside of a page gets longer after a touch, and the page around it hears of it', async ({ game }) => {
  test.setTimeout(240_000);
  const seen: Thing[][] = [];
  for (const silent of [false, true]) {
    if (silent) await loseSizes(game);
    // somebody who has bought twelve things. Only the list of receipts knows how many there are
    await game.open(openAs({ size: 'tablet' }));
    await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
    await everywhere(game, ['familyStore'], async () => {
      await game.do((g) => {
        const { net } = g.services;
        const real = net.call.bind(net) as (...all: unknown[]) => Promise<unknown>;
        const orders = Array.from({ length: 12 }, (_, i) => ({
          id: `o${i}`,
          offerId: g.stores.game.getState().content.offers[i % 4]!.id,
          forPlayerId: 'p1',
          provider: 'apple',
          status: 'granted',
          createdAt: g.now() - i * 864e5,
        }));
        net.call = ((route: string, ...rest: unknown[]) =>
          route === 'GET /v1/shop/orders' ? Promise.resolve(orders) : real(route, ...rest)) as never;
        g.nav.reset('globe');
        g.nav.push('familyStore');
      });
      await expect(game.page.getByTestId('store-order')).toHaveCount(3);
      await game.settled();
    });
    await game.control('Show all').tap();
    await expect(game.page.getByTestId('store-order')).toHaveCount(12);
    await game.settled(1_600);
    seen.push(await thingsOn(game));
    await game.page.screenshot({ path: join(SHOTS, `receipts${silent ? '' : '.told'}.png`) });
  }
  expect(unlike(seen[0]!, seen[1]!), 'the last line runs out softly above the button').toEqual([]);
});

test('an old size that comes late takes nothing back', async ({ game }) => {
  test.setTimeout(240_000);
  mkdirSync(SHOTS, { recursive: true });
  await sameDice(game);
  const screens: ScreenId[] = [
    'globe',
    'quests',
    'album',
    'bag',
    'shop',
    'wardrobe',
    'photo',
    'saga',
    'story',
    'settings',
  ];
  const told = await visit(game, screens, { size: 'phone' }, '.told');
  await tellOldSizes(game);
  const late = await visit(game, screens, { size: 'phone' }, '.late');
  const wrong = screens.flatMap((id) => unlike(told.get(id)!, late.get(id)!).map((what) => `${id}, ${what}`));
  expect(wrong).toEqual([]);
});

test('whoever opens a screen never sees something grow from nothing to its size', async ({ game }) => {
  await game.open({ size: 'phone' });
  /** How wide these things are in every picture since the screen was opened. `inside` says where in the first one the second one lies. */
  const watch = (screen: ScreenId, inside: string, thing: string): Promise<number[][]> =>
    game.do(
      async ({ nav }, [id, around, part]) => {
        nav.reset('globe');
        await new Promise((done) => setTimeout(done, 600));
        const seen: number[][] = [];
        (nav.push as (screen: string) => void)(id);
        for (let i = 0; i < 60; i++) {
          await new Promise(requestAnimationFrame);
          const [outer, inner] = [document.querySelector(around), document.querySelector(`${around} ${part}`)];
          if (!outer) continue;
          const [a, b] = [outer.getBoundingClientRect(), inner?.getBoundingClientRect()];
          seen.push(b ? [Math.round(b.x - a.x), Math.round(b.width)] : []);
        }
        return seen;
      },
      [screen, inside, thing] as const,
    );
  for (const [screen, inside, thing] of [
    // the bead on its string, the plates on their shelf, the ribbon behind its window
    ['settings', '[data-testid=volume-music]', ':scope > :last-child'],
    ['wardrobe', '[data-testid=drawers]', '[role=tab]'],
    ['quests', '[role=progressbar]', ':scope > * > :last-child'],
  ] as const) {
    const seen = await watch(screen, inside, thing.replace(':scope ', ''));
    expect(seen.length, screen).toBeGreaterThan(3);
    const end = seen.at(-1)!;
    expect(end, screen).toHaveLength(2);
    for (const one of seen) {
      expect(one, `${screen}: it is there in the first picture`).toHaveLength(2);
      expect(Math.max(...one.map((value, i) => Math.abs(value - end[i]!))), screen).toBeLessThanOrEqual(2);
    }
  }
});

test('a long list asks when it draws, and not in every picture', async ({ game }) => {
  await game.open({ size: 'phone' });
  await game.do((g) => {
    const { content } = g.stores.game.getState();
    g.give(content.species.slice(0, 300).map(({ id }) => ({ type: 'creature', speciesId: id })));
    g.nav.reset('garden');
  });
  await game.settled();
  await game.page.evaluate(() => {
    const [high, wide] = (['offsetHeight', 'offsetWidth'] as const).map(
      (name) => Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)!.get!,
    );
    const count = { asked: 0, ms: 0 };
    Object.assign(globalThis, { count });
    for (const [name, get] of [
      ['offsetHeight', high!],
      ['offsetWidth', wide!],
    ] as const)
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        get(this: HTMLElement) {
          const since = performance.now();
          const value = get.call(this) as number;
          count.asked++;
          count.ms += performance.now() - since;
          return value;
        },
      });
  });
  const counted = () =>
    game.page.evaluate(() => ({ ...(globalThis as unknown as { count: { asked: number; ms: number } }).count }));
  await game.tap('Everybody');
  await game.settled();
  const opened = await counted();
  const { frames, way } = await game.page.evaluate(async () => {
    const list = [...document.querySelectorAll<HTMLElement>('[data-testid^="tray-"] *')]
      .filter((one) => getComputedStyle(one).overflowY === 'auto' && one.scrollHeight > one.clientHeight)
      .sort((a, b) => b.scrollHeight - a.scrollHeight)[0]!;
    const frames = 120;
    for (let i = 0; i < frames; i++) {
      list.scrollTop += 60;
      await new Promise(requestAnimationFrame);
    }
    return { frames, way: list.scrollTop };
  });
  const scrolled = await counted();
  console.log(`opening asked ${opened.asked} times (${opened.ms.toFixed(1)} ms), ${frames} pictures of scrolling ${way} points
    asked ${scrolled.asked - opened.asked} times (${(scrolled.ms - opened.ms).toFixed(1)} ms)`);
  expect(way).toBeGreaterThan(3_000);
  // two numbers for the window and two for what lies in it, each time when new rows are made
  expect(scrolled.asked - opened.asked).toBeLessThan(frames * 12);
});
