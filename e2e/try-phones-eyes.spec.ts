/** SCRATCH of the fresh eyes for T-061. Says what happens and takes pictures; it does not judge. Deleted before the end. */
import { randomUUID } from 'node:crypto';
import type { Locator } from '@playwright/test';
import { front } from './support/everybody.ts';
import { addKid, confirm, inRealTime, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { makeFriends } from './support/journey.ts';
import { tremble } from './support/tremble.ts';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();
const boxes = (game: Game): Locator => game.page.getByRole('checkbox').filter({ visible: true });
const say = (...words: unknown[]): void => console.log('EYES', ...words);
const link = (code: string): string => `mirabrilla://join?code=${code}`;

const PAGES = [
  'dialog',
  'grown-up-question',
  'pairing-needs-account',
  'pairing-letter',
  'pairing-who',
  'pairing-age',
  'pairing-face',
  'pairing-consent',
  'pairing-code',
  'pairing-here',
  'pairing-join',
  'pairing-read',
  'pairing-check',
  'pairing-faces',
  'pairing-at-table',
  'pairing-seated',
  'account',
];
async function page(game: Game): Promise<string> {
  const seen: string[] = [(await game.state()).screen ?? 'nothing'];
  for (const id of PAGES) if (await at(game, id).count()) seen.push(id);
  return seen.join(' ');
}
const words = async (game: Game): Promise<string> =>
  (await front(game).innerText()).replace(/\s+/g, ' ').slice(0, 420);

async function openPairing(game: Game, params?: { kid?: string; add?: true }): Promise<void> {
  await game.do((g, wish) => {
    g.grownUp('yes');
    g.nav.push('pairPhone', wish);
  }, params);
  await game.at('pairPhone');
}
async function openJoining(game: Game, code?: string): Promise<void> {
  await inRealTime(game);
  await game.do((g, url) => {
    g.grownUp('yes');
    g.permit('camera', 'granted');
    if (url) g.link(url);
    else g.nav.push('joinFamily');
  }, code && link(code));
  await game.at('joinFamily');
}
async function readAloud(game: Game): Promise<string> {
  const letters = await at(game, 'pairing-letters').getAttribute('aria-label');
  return letters!.replace(/[^A-Z0-9]/g, '');
}
const home = async (game: Game): Promise<void> => {
  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
  await game.settled(500);
};
const speak = (game: Game, locale: 'en' | 'es'): Promise<void> =>
  game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);

/** What lies now where the finger was. */
const under = (game: Game, spot: { x: number; y: number }): Promise<string> =>
  game.page.evaluate(({ x, y }) => {
    const hit = document.elementFromPoint(x, y)?.closest('[role="button"], button, input, [role="checkbox"]');
    return hit ? `${hit.getAttribute('data-testid') ?? '-'} "${hit.getAttribute('aria-label') ?? ''}"` : 'nothing to touch';
  }, spot);

test('eyes 1: the second touch', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(290_000);
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  for (const size of ['phone', 'small', 'tablet'] as const) {
    await mum.page.setViewportSize(SIZES[size]);
    await kid.page.setViewportSize(SIZES[size]);
    const quick = async (game: Game, id: string, next: string): Promise<void> => {
      await game.settled(300);
      await at(game, id).scrollIntoViewIfNeeded();
      const box = (await at(game, id).boundingBox())!;
      await tremble(at(game, id), next);
      await game.settled(700);
      say(size, `"${id}" twice leads to`, await page(game), '· under the finger lies', await under(game, { x: box.x + box.width / 2, y: box.y + box.height / 2 }));
    };
    await home(mum);
    await openPairing(mum);
    await quick(mum, 'pairing-add', 'pairing-age');
    await home(mum);
    await openPairing(mum, { add: true });
    for (const age of ['little', 'kid', 'tween']) {
      await quick(mum, `pairing-age-${age}`, 'pairing-face');
      await home(mum);
      await openPairing(mum, { add: true });
    }
    await touch(mum, 'pairing-age-kid');
    await quick(mum, 'next', 'pairing-consent');
    if (await at(mum, 'pairing-consent').count()) {
      for (const box of [boxes(mum).first(), boxes(mum).last()]) await box.click();
      await quick(mum, 'pairing-not-now', 'pairing-who');
    }
    await home(mum);
    await openPairing(mum);
    await quick(mum, 'pairing-invite', 'pairing-code');
    await openJoining(kid);
    await kid.do((g) => g.permit('camera', 'unasked'));
    await quick(kid, 'pairing-join-child', 'pairing-read');
    say(size, 'the camera is now', await kid.do((g) => g.services.camera.status()));
    await home(kid);
    await openJoining(kid);
    await kid.do((g) => g.permit('camera', 'unasked'));
    await quick(kid, 'pairing-join-grown-up', 'pairing-read');
    say(size, 'the camera is now', await kid.do((g) => g.services.camera.status()));
    await home(kid);
    await openJoining(kid, 'BCDFGHJK');
    await touch(kid, 'pairing-join-child');
    await kid.do((g) => g.permit('camera', 'unasked'));
    await quick(kid, 'pairing-other', 'pairing-read');
    say(size, 'the camera is now', await kid.do((g) => g.services.camera.status()));
    await home(kid);
  }
});

test('eyes 2: letters by hand', async ({ game }) => {
  test.setTimeout(290_000);
  await game.open({ age: 'kid' });
  await makeFriends(game, ['plumpo']);
  await openJoining(game);
  await touch(game, 'pairing-join-child');
  const field = at(game, 'pairing-typed');
  await field.fill('BCDFGHJ');
  await field.press('Enter');
  await game.settled(300);
  await game.picture('b-count', { also: ['tablet'] });
  await game.page.setViewportSize(SIZES.small);
  await game.settled(500);
  say('small, with seven letters:', await page(game), '|', await words(game));
  if (await at(game, 'pairing-type').count()) await touch(game, 'pairing-type');
  await field.press('Enter');
  await game.settled(300);
  await game.picture('b-count-small');
  await game.do((g) => g.nav.back());
  await game.page.setViewportSize(SIZES.phone);
  for (let i = 1; i <= 7; i++) {
    await at(game, 'pairing-typed').fill(`BCDFGHJ${'23456789'[i]}`);
    await expect(at(game, 'pairing-check')).toBeVisible();
    if (i === 1) {
      await game.settled(9_000);
      await game.picture('b-check', { also: ['small', 'tablet'] });
    }
    await touch(game, 'pairing-yes');
    await game.page.waitForTimeout(1_500);
    say(`try ${i}:`, await words(game));
    if (i === 1) await game.picture('b-wrong', { also: ['small', 'tablet'] });
    if (i === 6) await game.picture('b-slow', { also: ['small', 'tablet'] });
    await touch(game, 'pairing-other');
    await game.settled(500);
    say('the field has', JSON.stringify(await at(game, 'pairing-typed').inputValue()), '|', await words(game));
    if (i === 1) await game.picture('b-field-wrong', { also: ['tablet'] });
    if (i === 6) await game.picture('b-field-next', { also: ['tablet'] });
  }
});

test('eyes 3: both ways of a grown-up, to the end', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(290_000);
  await mum.open();
  const { email, password } = await signUp(mum);
  await mum.do((g) => {
    g.run({ type: 'flag', key: 'onboarded', value: 1 });
    return g.stores.game.getState().syncNow();
  });
  const tablet = await anotherPhone({ age: 'adult' });
  await makeFriends(tablet, ['plumpo']);
  await openJoining(tablet);
  await touch(tablet, 'pairing-join-grown-up');
  await touch(tablet, 'pairing-login');
  await tablet.at('account');
  await at(tablet, 'account-email').fill(email);
  await at(tablet, 'account-password').fill(password);
  await touch(tablet, 'account-login');
  await expect.poll(async () => (await tablet.state()).session.status, { timeout: 30_000 }).toBe('signedIn');
  await tablet.settled(1_500);
  const dialog = tablet.page.getByTestId('dialog');
  for (let i = 0; i < 3 && (await dialog.count()); i++) {
    say('the dialog says', (await dialog.innerText()).replace(/\s+/g, ' '));
    await dialog.getByRole('button').first().click();
    await tablet.settled(900);
  }
  for (let i = 0; i < 3; i++) {
    await tablet.do((g) => g.nav.back());
    await tablet.settled(900);
    say(`back ${i + 1}:`, await page(tablet), (await tablet.state()).session.problem, '|', await words(tablet));
    if (i === 0) await tablet.picture('c-seated-again', { also: ['small', 'tablet'] });
  }
  // the very first pages of a new phone, a grown-up joins from there
  await openPairing(mum);
  await touch(mum, 'pairing-invite');
  const code = await readAloud(mum);
  const dad = await anotherPhone({ as: 'new' });
  await inRealTime(dad);
  await dad.do((g) => {
    g.grownUp('yes');
    g.permit('camera', 'granted');
  });
  for (let touches = 0; touches < 3; touches++) await touch(dad, 'wake');
  await touch(dad, 'welcome-next');
  await touch(dad, 'welcome-join');
  await dad.at('joinFamily');
  await touch(dad, 'pairing-join-grown-up');
  await at(dad, 'pairing-typed').fill(code);
  await dad.at('account');
  await touch(dad, 'account-next');
  await at(dad, 'account-year').fill('1983');
  await touch(dad, 'account-next');
  await at(dad, 'account-email').fill(`${randomUUID()}@family.test`);
  await at(dad, 'account-password').fill('three little lanterns');
  await touch(dad, 'account-next');
  await boxes(dad).first().click();
  await touch(dad, 'account-create');
  await expect.poll(async () => (await dad.state()).session.status, { timeout: 30_000 }).toBe('signedIn');
  await dad.settled(1_200);
  say('a new phone, after the form:', await page(dad), '|', await words(dad));
  for (let i = 0; i < 2; i++) {
    await dad.do((g) => g.nav.back());
    await dad.settled(900);
    const { screen, phase, player } = await dad.state();
    say(`back ${i + 1}:`, screen, phase, player.guest, player.profile.ageBand, '|', await words(dad));
  }
  await dad.picture('c-welcome-goes-on');
  if (await at(dad, 'welcome-join').count()) {
    await touch(dad, 'welcome-join');
    await dad.settled(700);
    say('"We already play" once more:', await page(dad), '|', await words(dad));
  }
});

test('eyes 4: our letter, and going on in Spanish', async ({ game }) => {
  test.setTimeout(200_000);
  await game.open();
  await inRealTime(game);
  await openPairing(game);
  const { email } = await signUp(game, { confirmed: false });
  await isSeen(game, email);
  await touch(game, 'pairing-letter-again');
  await isSeen(game, 'A new letter is on its way.');
  await game.picture('d-letter-sent', { also: ['small', 'tablet'] });
  await touch(game, 'pairing-opened');
  await isSeen(game, 'The link has not arrived with us yet.');
  await game.picture('d-letter-not-yet', { also: ['small'] });
  await speak(game, 'es');
  await home(game);
  await game.do((g) => g.parent(false));
  await confirm(game, email);
  await game.settled(1_200);
  say('the letter is open, and the rooms are closed:', await page(game));
  await game.picture('d-go-on', { also: ['small', 'tablet'], languages: ['es'] });
});

test('eyes 5: a child comes back to its chair, first without a network', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(290_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, child);
  await mum.do(async (g, id) => {
    const { net } = g.services;
    const phone = (await net.call('GET /v1/sessions')).find((one) => one.playerId === id)!;
    await net.call('DELETE /v1/sessions/:id', { params: { id: phone.id } });
  }, child.id);
  await kid.do((g) => {
    g.run({ type: 'profile.update', patch: { nickname: 'brave-lantern' } });
    return g.stores.game.getState().syncNow();
  });
  await expect.poll(async () => (await kid.state()).session.problem).toBe('expired');
  await kid.settled(5_000);
  await openJoining(kid);
  await kid.picture('e-read-again', { also: ['small', 'tablet'] });
  await openPairing(mum, { kid: child.id });
  const code = await readAloud(mum);
  await kid.do((g, text) => g.scan(text), link(code));
  await expect(at(kid, 'pairing-check')).toBeVisible();
  await kid.picture('e-check-again', { also: ['small', 'tablet'] });
  await kid.do((g) => g.offline(true));
  await touch(kid, 'pairing-yes');
  await kid.page.waitForTimeout(2_000);
  say('without a network:', await words(kid));
  await kid.picture('e-offline', { also: ['small', 'tablet'] });
  await kid.do((g) => g.offline(false));
  await touch(kid, 'pairing-yes');
  await expect(kid.page.getByTestId('dialog')).toBeVisible({ timeout: 30_000 });
  say('with one:', await page(kid), (await kid.page.getByTestId('dialog').innerText()).replace(/\s+/g, ' '));
});

test('eyes 6: a link from the camera of the phone while a page is open, and midnight', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(290_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum);
  await openPairing(mum, { kid: child.id });
  const code = await readAloud(mum);
  await mum.settled(500);
  say('it works', (await at(mum, 'pairing-until').innerText()).trim());
  // the same moment on a phone where it is nearly midnight
  await mum.do((g) => g.setTime(`${g.state().time.slice(0, 11)}23:57`));
  await mum.page.waitForTimeout(6_500);
  say('five to twelve:', await page(mum), '|', (await words(mum)).slice(0, 200));
  await mum.picture('f-night', { also: ['small'] });

  const kid = await anotherPhone({ age: 'kid' });
  await openJoining(kid);
  await touch(kid, 'pairing-join-child');
  await kid.settled(400);
  await kid.do((g, url) => g.link(url), link(code));
  await kid.settled(1_200);
  say('a link while the camera looks:', await page(kid), '|', await words(kid));
  await touch(kid, 'pairing-join-child');
  await touch(kid, 'pairing-yes');
  await expect(kid.page.getByTestId('dialog')).toBeVisible({ timeout: 30_000 });
  await kid.tap('Let’s go!');
  await kid.settled(800);
  say('and then:', await page(kid));
  await kid.do((g) => g.nav.back());
  await kid.settled(500);
  say('nothing is left below:', await page(kid));
});
