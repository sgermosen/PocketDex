/** A scratch test of the second pair of eyes on the settings. It is deleted before the task is done. */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Locator } from '@playwright/test';
import type { LegalId } from '../apps/mobile/src/contracts/legal.ts';
import { picturesOf } from '../apps/mobile/src/features/settings/settings.ts';
import { LEGAL } from '../apps/mobile/src/generated/legal.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';

const tell = (what: string, value: unknown): void => console.log(`EYES ${what}: ${JSON.stringify(value)}`);
const at = (game: Game, id: string | RegExp): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string | RegExp): Promise<void> => at(game, id).first().click();
const change = (game: Game, patch: Record<string, unknown>) =>
  game.do((g, wish) => g.stores.device.getState().change(wish), patch);
const speak = (game: Game, locale: 'en' | 'es') => change(game, { locale });
const screenOf = (game: Game) => game.do((g) => g.state().screen);
async function shot(game: Game, name: string): Promise<void> {
  const folder = join(root, '.shots', basename(test.info().file, '.spec.ts'));
  mkdirSync(folder, { recursive: true });
  await game.page.screenshot({ path: join(folder, `${name}.png`) });
}
async function both(game: Game, name: string): Promise<void> {
  for (const locale of ['en', 'es'] as const) {
    await speak(game, locale);
    await game.settled(450);
    await shot(game, `${name}.${locale}`);
  }
  await speak(game, 'en');
}
async function openSettings(game: Game): Promise<void> {
  await touch(game, 'hud-keeper');
  await game.at('settings');
}
/** Everything that is said, with the language of the voice. */
async function listen({ page }: Game): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(globalThis, { spoken });
    speechSynthesis.speak = ({ text, lang }) => void spoken.push(`${lang}: ${text}`);
    speechSynthesis.cancel = () => void spoken.push('(quiet)');
  });
  return () => page.evaluate(() => (globalThis as unknown as { spoken: string[] }).spoken);
}
/** A finger that goes from here to there, as a phone feels it. */
async function drag(game: Game, from: { x: number; y: number }, by: { x: number; y: number }, steps = 14): Promise<void> {
  const hand = await game.page.context().newCDPSession(game.page);
  const point = (i: number) => [{ x: from.x + (by.x * i) / steps, y: from.y + (by.y * i) / steps, id: 1 }];
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
  for (let i = 1; i <= steps; i++) {
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i) });
    await game.page.waitForTimeout(16);
  }
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await hand.detach();
}
const middle = async (one: Locator) => {
  const { x, y, width, height } = (await one.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};
const listAt = (game: Game) => at(game, 'settings-list').evaluate((one) => Math.round(one.scrollTop));

const call = (game: Game, nickname: string) =>
  game.do((g, name) => g.stores.game.getState().run({ type: 'profile.update', patch: { nickname: name } }), nickname);
const boxOf = async (one: Locator) => {
  const { x, y, width, height } = (await one.boundingBox())!;
  return [x, y, width, height].map(Math.round);
};

test('eyes: the first picture with every kind of name, and the highest bubble', async ({ game }) => {
  test.setTimeout(260_000);
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  for (const size of ['small', 'phone', 'tablet', 'closed', 'square'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    for (const [name, nickname] of [
      ['short', 'Mossy Boot'],
      ['lucky', 'Lucky Ladybird'],
      ['wide', 'Wandering Mushroom'],
    ] as const) {
      if (name !== 'wide' && (size === 'closed' || size === 'square')) continue;
      await call(game, nickname);
      await both(game, `name-${size}-${name}`);
      const patch = at(game, 'name-badge').locator('xpath=ancestor::*[@role="img"]');
      tell(`${size}, ${name}`, {
        patch: await boxOf(patch),
        badge: await boxOf(at(game, 'name-badge').locator('> *')),
        arrows: await boxOf(at(game, 'card-next')),
      });
    }
  }
  for (let i = 0; i < 5; i++) await touch(game, 'card-next');
  for (const size of ['small', 'phone', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await both(game, `highest-${size}`);
  }
  await change(game, { leftHanded: true });
  await game.page.setViewportSize(SIZES.small);
  await both(game, 'highest-small-left');
  await game.page.setViewportSize({ width: 360, height: 640 });
  await both(game, 'highest-360');
});

test('eyes: three answers and the old name', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await openSettings(game);
  await touch(game, 'roll-name');
  for (const size of ['small', 'phone'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await both(game, `old-name-${size}`);
  }
  await game.do((g) => g.letters(2));
  await game.page.setViewportSize(SIZES.small);
  await both(game, 'old-name-large');
  await game.do((g) => g.letters(1));
  await touch(game, 'to-help');
  await game.settled();
  for (const size of ['small', 'phone'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await both(game, `help-${size}`);
  }
  await game.page.setViewportSize({ width: 360, height: 640 });
  await both(game, 'help-360');
});

test('eyes: how quickly a long text is there, three times', async ({ game }) => {
  await game.open({ age: 'adult' });
  await openSettings(game);
  for (let round = 1; round <= 3; round++)
    for (const id of ['privacy-notice', 'terms-of-use', 'before-the-first-walk'] as const) {
      const ms = await game.page.evaluate(async (text) => {
        const start = performance.now();
        globalThis.__game!.nav.push('legal', { text });
        while (!document.querySelector(`[data-testid="text-${text}"] [role=heading]`))
          await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return Math.round(performance.now() - start);
      }, id);
      await game.settled();
      tell(`round ${round}: ${id}`, ms);
      await at(game, `text-${id}`).getByTestId('back').first().click();
      await game.settled(400);
    }
});

test('eyes: two quick touches on everything that opens something', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.grownUp('ask'));
  await openSettings(game);
  await at(game, 'write-to-us').scrollIntoViewIfNeeded();
  await at(game, 'write-to-us').dblclick();
  await game.settled(500);
  tell('questions after two touches on the letter', await game.page.getByTestId('grown-up-question').count());
  await game.tap('Cancel');
  await game.settled(500);
  tell('and after "Cancel"', {
    questions: await game.page.getByTestId('grown-up-question').count(),
    screen: await screenOf(game),
    opened: await game.do((g) => g.diary().opened),
  });
  await game.do((g) => g.grownUp('yes'));
  await at(game, 'write-to-us').dblclick();
  await game.settled(500);
  tell('letters after two touches', await game.do((g) => g.diary().opened));
  await touch(game, 'to-credits');
  await game.settled();
  await at(game, 'credit-map').dblclick();
  await game.settled(500);
  tell('pages after two touches on the map', await game.do((g) => g.diary().opened));
  await at(game, 'credit-letters').dblclick();
  await game.settled(500);
  tell('trays of the letters', await game.page.getByTestId('licence').count());
  await at(game, 'licence').getByTestId('back').first().click();
  await game.settled(500);
  await at(game, 'credit-software').dblclick();
  await game.settled(500);
  tell('trays of the software', await game.page.getByTestId('software').count());
  await at(game, 'software').getByTestId('back').first().click();
  await game.settled(500);
  await at(game, 'credits').getByTestId('back').first().dblclick();
  await game.settled(500);
  tell('two touches on the way back', await screenOf(game));
});

test('eyes: the list of software cannot be read, and then it can', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.nav.push('credits'));
  await game.settled();
  const asked: string[] = [];
  await game.page.route(/licences/, (route) => {
    asked.push(route.request().url());
    return route.abort();
  });
  await touch(game, 'credit-software');
  await game.settled();
  tell('asked for', asked.length);
  await both(game, 'software-stuck');
  await game.page.unroute(/licences/);
  await at(game, 'software').getByRole('button', { name: /again/i }).first().click();
  await game.settled();
  tell('and then it is there', await at(game, 'software').getByTestId(/^part-/).count());
});

test('eyes: a text that does not exist, and the page for children on a new phone', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('legal', { text: 'nonsense' as LegalId }));
  await game.settled();
  tell('a text that does not exist', await screenOf(game));
  await game.open({ as: 'new' });
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  await both(game, 'new-phone');
  tell('badge', await at(game, 'name-badge').first().textContent());
  await at(game, 'text-privacy-for-children').getByTestId('back').first().click();
  await game.settled();
  tell('and back', await screenOf(game));
});

test('eyes: the next text in the other language', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'adult' });
  await openSettings(game);
  await touch(game, 'read-terms-of-use');
  await game.settled();
  await touch(game, 'read-in-es');
  await game.settled();
  await at(game, 'text-terms-of-use').getByRole('button', { name: 'Cómo nos tratamos' }).first().click();
  await game.settled();
  await shot(game, 'next-in-spanish');
  tell('title of the next one', await at(game, 'text-community-rules').getByRole('heading').first().textContent());
  await at(game, 'text-community-rules').getByRole('button', { name: 'Antes del primer paseo' }).first().click();
  await game.settled();
  tell('and of the one after it', await at(game, 'text-before-the-first-walk').getByRole('heading').first().textContent());
  await touch(game, 'read-in-en');
  await game.settled();
  await at(game, 'text-before-the-first-walk').getByTestId('back').first().click();
  await game.settled();
  tell('back again', await at(game, 'text-community-rules').getByRole('heading').first().textContent());
  tell('said', await spoken());
});
