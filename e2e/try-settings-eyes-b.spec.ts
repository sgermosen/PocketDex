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

test('eyes: the whole list in one long picture', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.room({ support: 'full' }));
  await openSettings(game);
  for (const [name, width, height] of [
    ['long-phone', 390, 2500],
    ['long-small', 320, 2700],
    ['long-tablet', 820, 2300],
  ] as const) {
    await game.page.setViewportSize({ width, height });
    await both(game, name);
  }
  await game.page.setViewportSize(SIZES.tablet);
  await both(game, 'tablet-top');
  await change(game, { leftHanded: true, bigButtons: true, calmMotion: true, readAloud: true });
  await game.page.setViewportSize({ width: 390, height: 2500 });
  await both(game, 'long-left-big');
});

test('eyes: read to me, there and back again', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little' });
  await change(game, { readAloud: true });
  await openSettings(game);
  tell('settings opened with "Read to me"', await spoken());
  await touch(game, 'read-privacy-for-children');
  await game.at('legal');
  await game.settled();
  const count = async () => (await spoken()).length;
  tell('page opened', await spoken());
  let before = await count();
  await touch(game, 'card-next');
  await game.settled(900);
  tell('next', (await spoken()).slice(before));
  before = await count();
  await touch(game, 'card-back');
  await game.settled(900);
  tell('back', (await spoken()).slice(before));
  before = await count();
  await touch(game, 'card-next');
  await game.settled(900);
  tell('next again', (await spoken()).slice(before));
  // to another page and back: nobody says it again
  before = await count();
  await at(game, 'text-privacy-for-children').getByRole('button', { name: /privacy notice/i }).first().click();
  await game.settled(900);
  tell('notice opened', (await spoken()).slice(before));
  before = await count();
  await at(game, 'text-privacy-notice').getByTestId('back').click();
  await game.settled(900);
  tell('back from the notice', (await spoken()).slice(before));
  // another language while the page is open
  before = await count();
  await touch(game, 'read-in-es');
  await game.settled(900);
  tell('Español chosen', (await spoken()).slice(before));
});

test('eyes: the language of a text goes along to the next one', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.nav.push('legal', { text: 'before-the-first-walk' }));
  await game.settled();
  await touch(game, 'read-in-es');
  await game.settled();
  const links = await at(game, 'text-before-the-first-walk').getByRole('button').allTextContents();
  tell('buttons of the Spanish text', links);
  await game.do((g) => g.nav.push('legal', { text: 'terms-of-use' }));
  await game.settled();
  await touch(game, 'read-in-es');
  await game.settled();
  const link = at(game, 'text-terms-of-use').getByRole('button', { name: /reglas/i }).first();
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await game.settled();
  tell('the next text', await at(game, /^text-/).getByRole('heading').first().textContent());
});

test('eyes: a quick finger on the old name, on the dice, on the help', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  await touch(game, 'roll-name');
  await game.settled(400);
  const place = await middle(at(game, 'old-name'));
  await at(game, 'old-name').dblclick({ delay: 30 });
  await game.settled(600);
  const under = await game.page.evaluate(({ x, y }) => {
    const one = document.elementFromPoint(x, y)?.closest('[data-testid]');
    return one?.getAttribute('data-testid') ?? null;
  }, place);
  tell('after two quick touches on the old name', { screen: await screenOf(game), under });
  await shot(game, 'old-name-twice');
  if ((await screenOf(game)) !== 'settings') await game.do((g) => g.nav.back());
  await game.settled(600);
  await at(game, 'roll-name').dblclick({ delay: 30 });
  await game.settled(500);
  tell('after two quick touches on the dice', { screen: await screenOf(game), old: await at(game, 'old-name').count() });
  await at(game, 'to-help').dblclick({ delay: 30 });
  await game.settled(600);
  tell('two quick touches on the help', {
    help: await at(game, 'help').count(),
    helper: await game.do((g) => g.state().player.profile.helper),
  });
});

test('eyes: a phone is folded at the end of the list', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await openSettings(game);
  for (const share of [0.4, 0.95]) {
    const list = at(game, 'settings-list');
    await list.evaluate((one, to) => {
      one.scrollTop = (one.scrollHeight - one.clientHeight) * to;
    }, share);
    await game.page.waitForTimeout(400);
    const before = await listAt(game);
    await shot(game, `fold-${share}-before`);
    await game.page.setViewportSize(SIZES.book);
    await game.settled(700);
    const open = await listAt(game);
    await shot(game, `fold-${share}-open`);
    await game.page.setViewportSize(SIZES.closed);
    await game.settled(700);
    tell(`fold at ${share}`, { before, open, after: await listAt(game) });
    await shot(game, `fold-${share}-after`);
  }
});

test('eyes: the switch of the big buttons stays under the finger', async ({ game }) => {
  for (const size of ['small', 'phone'] as const) {
    await game.open({ age: 'kid', size });
    await openSettings(game);
    for (const id of ['bigButtons', 'leftHanded', 'calmMotion', 'readAloud', 'batterySaver']) {
      const one = at(game, `switch-${id}`);
      await one.scrollIntoViewIfNeeded();
      await game.settled(300);
      const before = await one.boundingBox();
      await one.click();
      await game.settled(500);
      const after = await one.boundingBox();
      tell(`${size}, ${id}`, { before: [before!.x, before!.y], after: [after!.x, after!.y] });
    }
  }
});

test('eyes: a voice for "Like the phone"', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'kid' });
  await change(game, { readAloud: true });
  await openSettings(game);
  for (const id of ['es', 'auto', 'en', 'es', 'auto']) {
    const before = (await spoken()).length;
    await touch(game, `language-${id}`);
    await game.settled(300);
    tell(`language-${id}`, (await spoken()).slice(before));
  }
});

test('eyes: a finger that scrolls over a slider, and one that pulls the bead', async ({ game }) => {
  await game.open({ age: 'little' });
  await openSettings(game);
  await game.settled();
  const volume = () => game.do((g) => g.state().device.settings.music);
  const start = { volume: await volume(), list: await listAt(game) };
  await drag(game, await middle(at(game, 'volume-music')), { x: 6, y: -160 });
  await game.settled(500);
  tell('scrolled over the slider', { start, volume: await volume(), list: await listAt(game), screen: await screenOf(game) });
  await at(game, 'settings-list').evaluate((one) => one.scrollTo(0, 0));
  await game.settled(300);
  await drag(game, await middle(at(game, 'volume-music')), { x: -90, y: 14 });
  await game.settled(500);
  tell('pulled the bead', { volume: await volume(), list: await listAt(game), screen: await screenOf(game) });
  // the list at its top, pulled down
  await drag(game, await middle(at(game, 'line-haptics')), { x: 0, y: 220 });
  await game.settled(700);
  tell('pulled the list down at its top', { screen: await screenOf(game) });
});

test('eyes: the app is stopped in the very moment of a touch', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  await touch(game, 'switch-readAloud');
  await touch(game, 'switch-leftHanded');
  await touch(game, 'volume-sounds-less');
  // no g.save(): the phone is empty, or somebody has wiped the app away
  await game.page.reload();
  await game.page.waitForFunction(() => globalThis.__game?.ready(), null, { timeout: 60_000 });
  tell('settings after a hard stop', await game.do((g) => g.state().device.settings));
  await game.do((g) => g.nav.push('legal', { text: 'terms-of-use' }));
  await game.settled();
  await game.reopen();
  await game.settled();
  tell('opened again on a text', await screenOf(game));
});

test('eyes: how quickly a long text is there', async ({ game }) => {
  await game.open({ age: 'adult' });
  await openSettings(game);
  for (const id of ['terms-of-use', 'privacy-notice', 'before-the-first-walk', 'privacy-for-children'] as const) {
    const ms = await game.page.evaluate(async (text) => {
      const start = performance.now();
      globalThis.__game!.nav.push('legal', { text });
      while (!document.querySelector(`[data-testid="text-${text}"] [role=heading]`))
        await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return Math.round(performance.now() - start);
    }, id);
    await game.settled();
    const last = await at(game, `text-${id}`).evaluate((one) => one.textContent?.length);
    tell(`${id} is there after`, { ms, letters: last });
    await at(game, `text-${id}`).getByTestId('back').first().click();
    await game.settled(500);
  }
});

const TEXTS = Object.keys(LEGAL.en) as LegalId[];
test('eyes: the seven texts from the first to the last word', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'adult' });
  await game.do((g) => g.grownUp('yes'));
  for (const id of TEXTS) {
    await game.do((g, text) => g.nav.push('legal', { text }), id);
    await game.settled();
    await game.page.setViewportSize({ width: 390, height: 3000 });
    for (const locale of ['en', 'es'] as const) {
      await speak(game, locale);
      await game.settled(1_200);
      const length = await at(game, `text-${id}`).evaluate((one) =>
        Math.max(...[...one.querySelectorAll('*')].map((inner) => inner.scrollHeight)),
      );
      tell(`${id} in ${locale}`, { length });
      await game.page.setViewportSize({ width: 390, height: Math.min(9_000, length + 200) });
      await game.settled(700);
      await shot(game, `text-${id}.${locale}`);
      await game.page.setViewportSize({ width: 390, height: 3000 });
    }
    await speak(game, 'en');
    for (const size of ['small', 'tablet'] as const) {
      await game.page.setViewportSize(SIZES[size]);
      await game.settled(400);
      await shot(game, `text-${id}.${size}`);
    }
    await game.page.setViewportSize(SIZES.phone);
    await at(game, `text-${id}`).getByTestId('back').first().click();
    await game.settled(500);
  }
});

test('eyes: the locked page, and two quick touches on its link', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  await touch(game, 'read-terms-of-use');
  await game.settled();
  await game.do((g) => g.grownUp('ask'));
  const money = at(game, 'text-terms-of-use').getByRole('button', { name: 'Purchases and refunds' }).first();
  await money.scrollIntoViewIfNeeded();
  await money.dblclick({ delay: 30 });
  await game.settled(700);
  await shot(game, 'locked-asks');
  tell('asks', { screen: await screenOf(game), question: await game.page.getByTestId('grown-up-question').count() });
  await game.do((g) => g.grownUp('yes'));
  await game.tap('Cancel');
  await game.settled(700);
  tell('after no', { screen: await screenOf(game), terms: await at(game, 'text-terms-of-use').count() });
  // the page behind the question, as it would look when the question is slow
  await game.do((g) => {
    g.grownUp('ask');
    g.nav.push('legal', { text: 'refunds' });
  });
  await game.page.waitForTimeout(250);
  await shot(game, 'locked-behind');
  await game.settled(500);
  await both(game, 'locked');
});

test('eyes: free software, letters, a licence', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.offline(true));
  await game.do((g) => g.nav.push('credits'));
  await game.settled();
  for (const size of ['small', 'phone', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await both(game, `credits-${size}`);
    await touch(game, 'credit-letters');
    await game.settled();
    await shot(game, `letters-${size}`);
    await at(game, 'licence').getByTestId('back').click();
    await game.settled(500);
    await at(game, 'credit-software').scrollIntoViewIfNeeded();
    await touch(game, 'credit-software');
    await game.settled();
    await shot(game, `software-${size}`);
    await at(game, 'software').getByTestId(/^part-/).nth(1).dblclick({ delay: 30 });
    await game.settled();
    await shot(game, `licence-${size}`);
    tell(`${size}: trays that are open`, await game.page.getByTestId(/^(licence|software|credits)$/).count());
    await at(game, 'licence').getByTestId('back').click();
    await game.settled(500);
    await at(game, 'software').getByTestId('back').click();
    await game.settled(500);
  }
});

const COUNT = picturesOf(LEGAL.en['privacy-for-children'].blocks).length;
test('eyes: eight pictures on a small phone, in both languages', async ({ game }) => {
  test.setTimeout(200_000);
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  for (let i = 0; i < COUNT; i++) {
    await both(game, `card-small-${i}`);
    if (i < COUNT - 1) await touch(game, 'card-next');
    await game.settled(500);
  }
});
test('eyes: eight pictures on a phone and a tablet', async ({ game }) => {
  test.setTimeout(200_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  for (let i = 0; i < COUNT; i++) {
    await shot(game, `card-phone-${i}.en`);
    if (i % 3 === 0) {
      await game.page.setViewportSize(SIZES.tablet);
      await game.settled(500);
      await shot(game, `card-tablet-${i}.en`);
      await game.page.setViewportSize(SIZES.phone);
      await game.settled(400);
    }
    if (i < COUNT - 1) await touch(game, 'card-next');
    await game.settled(500);
  }
  // the page as it is below the pictures
  await game.page.setViewportSize({ width: 390, height: 1900 });
  await both(game, 'children-long');
  await game.page.setViewportSize({ width: 320, height: 1700 });
  await both(game, 'children-long-small');
});

test('eyes: how much help, on a small phone', async ({ game }) => {
  await game.open({ age: 'little', size: 'small' });
  await openSettings(game);
  await touch(game, 'to-help');
  await game.settled();
  for (const id of ['little', 'classic', 'explorer']) {
    await touch(game, `help-${id}`);
    await both(game, `help-small-${id}`);
  }
  await change(game, { leftHanded: true, bigButtons: true });
  await both(game, 'help-small-left');
  await game.page.setViewportSize(SIZES.phone);
  await both(game, 'help-phone-left');
});

test('eyes: a phone where nobody has played yet reads the page for children', async ({ game }) => {
  await game.open({ as: 'new' });
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  await shot(game, 'new-phone');
  tell('badge', await at(game, 'name-badge').first().textContent());
  await touch(game, 'read-in-es');
  await game.settled();
  await shot(game, 'new-phone-es');
  await at(game, 'text-privacy-for-children').getByTestId('back').click();
  await game.settled();
  tell('and back', await screenOf(game));
});

test('eyes: at night, over midnight, and with something broken', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-30T23:58' });
  await game.do((g) =>
    g.services.local.set('stumbles', [
      { code: 'KFD7X', at: g.now() - 60_000, where: 'globe', what: 'x', version: '1.0.0' },
    ]),
  );
  await openSettings(game);
  tell('before midnight', await at(game, 'mishap').allTextContents());
  await game.do((g) => g.passTime(5 * 60_000));
  await game.settled();
  tell('after midnight', { screen: await screenOf(game), codes: await at(game, 'mishap').allTextContents() });
  await shot(game, 'midnight');
  await touch(game, 'to-credits');
  await game.settled();
  await at(game, 'credits').getByTestId('back').click();
  await game.settled();
  tell('after another page', await at(game, 'mishap').allTextContents());
  const place = await listAt(game);
  tell('the list is where it was', place);
  expect(place).toBeGreaterThanOrEqual(0);
});
