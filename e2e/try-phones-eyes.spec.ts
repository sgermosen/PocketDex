/** SCRATCH of the fresh eyes for T-061. Says what happens and takes pictures; it does not judge. Deleted before the end. */
import { randomUUID } from 'node:crypto';
import { DEFAULT_AVATAR } from '@game/core';
import type { Locator } from '@playwright/test';
import { front } from './support/everybody.ts';
import { addKid, inRealTime, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { makeFriends } from './support/journey.ts';
import { tremble } from './support/tremble.ts';
import { listen } from './support/voice.ts';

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

test('eyes 1: the second touch', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(240_000);
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  for (const size of ['phone', 'small', 'tablet'] as const) {
    await mum.page.setViewportSize(SIZES[size]);
    await kid.page.setViewportSize(SIZES[size]);
    const quick = async (game: Game, id: string, next: string): Promise<void> => {
      await game.settled(300);
      await at(game, id).scrollIntoViewIfNeeded();
      await tremble(at(game, id), next);
      await game.settled(500);
      say(size, `"${id}" twice leads to`, await page(game));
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
    await kid.do((g) => g.permit('camera', 'unasked'));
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

test('eyes 2: five minutes are over while the code is shown', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(200_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum);
  const over = (game: Game): Promise<void> =>
    game.do((g) => {
      g.grownUp('ask');
      g.stores.device.setState({ parentUntil: g.services.clock.now() + 1_500 });
    });
  await openPairing(mum, { kid: child.id });
  await expect(at(mum, 'pairing-letters')).toBeVisible();
  await over(mum);
  await expect(at(mum, 'grown-up-question')).toBeVisible();
  await mum.picture('door-over-code', { also: ['small'] });
  const kid = await anotherPhone({ as: 'new' });
  await pair(kid, { code: await readAloud(mum) });
  await mum.page.waitForTimeout(7_000);
  say('somebody came in while the question was open:', await page(mum));
  await mum.picture('door-over-here');
  await mum.page.getByTestId('grown-up-cancel').click();
  await mum.settled(600);
  say('after "cancel":', await page(mum));
});

test('eyes 3: a second grown-up with the real form, in Spanish', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(240_000);
  await mum.open();
  await signUp(mum);
  await openPairing(mum);
  await touch(mum, 'pairing-invite');
  const code = await readAloud(mum);
  const dad = await anotherPhone();
  await speak(dad, 'es');
  await openJoining(dad);
  await touch(dad, 'pairing-join-grown-up');
  await at(dad, 'pairing-typed').fill(code);
  await dad.at('account');
  await dad.settled(400);
  say('dad reads', await words(dad));
  await touch(dad, 'account-next');
  await at(dad, 'account-year').fill('1983');
  await touch(dad, 'account-next');
  const email = `${randomUUID()}@family.test`;
  await at(dad, 'account-email').fill(email);
  await at(dad, 'account-password').fill('three little lanterns');
  await touch(dad, 'account-next');
  await boxes(dad).first().click();
  await touch(dad, 'account-create');
  await expect.poll(async () => (await dad.state()).session.status, { timeout: 30_000 }).toBe('signedIn');
  await dad.settled(900);
  say('after the form:', await page(dad), '|', await words(dad));
  await dad.picture('dad-after-form', { languages: ['es'] });
  for (let i = 0; i < 3; i++) {
    await dad.do((g) => g.nav.back());
    await dad.settled(700);
    say(`back ${i + 1}:`, await page(dad), '|', await words(dad));
    if (i === 0) await dad.picture('dad-one-back', { also: ['small'] });
  }
  await expect(at(mum, 'pairing-here')).toBeVisible();
});

test('eyes 4: a phone signs in on the way to the table', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(200_000);
  await mum.open();
  const { email, password } = await signUp(mum);
  const tablet = await anotherPhone({ age: 'adult', size: 'tablet' });
  await openJoining(tablet);
  await touch(tablet, 'pairing-join-grown-up');
  await touch(tablet, 'pairing-login');
  await tablet.at('account');
  await at(tablet, 'account-email').fill(email);
  await at(tablet, 'account-password').fill(password);
  await touch(tablet, 'account-login');
  await expect.poll(async () => (await tablet.state()).session.status, { timeout: 30_000 }).toBe('signedIn');
  await tablet.settled(900);
  say('after signing in:', await page(tablet), '|', await words(tablet));
  await tablet.picture('login-done', { languages: ['en'] });
  const dialog = tablet.page.getByTestId('dialog');
  if (await dialog.count()) {
    say('the dialog says', (await dialog.innerText()).replace(/\s+/g, ' '));
    await dialog.getByRole('button').first().click();
    await tablet.settled(700);
  }
  say('then:', await page(tablet), '|', await words(tablet));
  for (let i = 0; i < 3; i++) {
    await tablet.do((g) => g.nav.back());
    await tablet.settled(700);
    say(`back ${i + 1}:`, await page(tablet), '|', await words(tablet));
  }
});

test('eyes 5: hello in Spanish, and with a network that breaks off', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(240_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum, { ageBand: 'little' });
  // the first phone of this child plays already
  const first = await anotherPhone({ as: 'new' });
  await speak(first, 'es');
  await openJoining(first, child.code);
  await touch(first, 'pairing-join-child');
  await touch(first, 'pairing-yes');
  await expect(first.page.getByTestId('dialog')).toBeVisible({ timeout: 30_000 });
  await first.picture('es-hello', { also: ['small', 'tablet'], languages: ['es'] });
  await first.do((g) => {
    g.run({ type: 'flag', key: 'onboarded', value: 1 });
    return g.stores.game.getState().syncNow();
  });
  // a guest who has found somebody comes in as the same child
  await openPairing(mum, { kid: child.id });
  const second = await anotherPhone({ age: 'little' });
  await speak(second, 'es');
  await makeFriends(second, ['plumpo']);
  await openJoining(second, await readAloud(mum));
  await touch(second, 'pairing-join-child');
  await second.settled(500);
  await second.picture('es-check-guest', { also: ['small', 'tablet'], languages: ['es'] });
  await touch(second, 'pairing-yes');
  await second.page.waitForTimeout(6_000);
  say('a guest with a friend became a child who plays already:', await page(second), (await second.state()).session.problem);
  await second.picture('es-hello-again', { also: ['small', 'tablet'], languages: ['es'] });

  // the answer to the code arrives, and nothing after it
  const { code } = await addKid(mum);
  const third = await anotherPhone({ as: 'new' });
  await openJoining(third, code);
  await touch(third, 'pairing-join-child');
  await third.page.route('**/v1/me', (route) => route.abort('connectionreset'));
  await third.page.route('**/v1/player**', (route) => route.abort('connectionreset'));
  await touch(third, 'pairing-yes');
  await third.page.waitForTimeout(5_000);
  say('the network breaks off after the code:', await page(third), '|', await words(third));
  await third.picture('broken-hello', { languages: ['en'] });
  const { session, player, phase } = await third.state();
  say('who is it now', phase, player.profile.nickname, player.guest, session.status, session.role);
  await third.page.unroute('**/v1/me');
  await third.page.unroute('**/v1/player**');
  await third.page.waitForTimeout(12_000);
  const later = await third.state();
  say('and later', later.phase, later.player.profile.nickname, later.player.guest, await page(third), '|', await words(third));
});

test('eyes 6: wrong letters, five times and more', async ({ game }) => {
  test.setTimeout(200_000);
  await game.open({ age: 'kid' });
  await openJoining(game);
  await touch(game, 'pairing-join-child');
  const field = at(game, 'pairing-typed');
  await field.fill('BCDFGHJ');
  await field.press('Enter');
  await game.settled(300);
  say('seven letters and "done":', await words(game));
  for (let i = 1; i <= 7; i++) {
    await field.fill(`BCDFGHJ${'23456789'[i]}`);
    await expect(at(game, 'pairing-check')).toBeVisible();
    await touch(game, 'pairing-yes');
    await expect(at(game, 'pairing-other').or(at(game, 'pairing-yes'))).toBeEnabled();
    await game.page.waitForTimeout(700);
    say(`try ${i}:`, await words(game));
    if (i === 1) await game.picture('wrong-by-hand', { also: ['small', 'tablet'] });
    if (i === 6) await game.picture('slow-down', { also: ['small', 'tablet'] });
    await touch(game, 'pairing-other');
    say('the field has', JSON.stringify(await field.inputValue()));
  }
  // the camera sees the same picture again
  await game.do((g) => g.nav.back());
  await touch(game, 'pairing-join-child');
  await game.do((g, text) => g.scan(text), link('BCDFGHJK'));
  await expect(at(game, 'pairing-check')).toBeVisible();
  await touch(game, 'pairing-other');
  await game.do((g, text) => g.scan(text), link('BCDFGHJK'));
  await game.settled(500);
  say('"another code", and the phone still points at the old one:', await page(game));
});

test('eyes 7: the app is closed at the worst moment', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(240_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum, { ageBand: 'little' });
  await openPairing(mum, { kid: child.id });
  const code = await readAloud(mum);
  await mum.reopen();
  say('mum opens the app again:', await page(mum));
  const kid = await anotherPhone({ age: 'little' });
  await kid.do((g, avatar) => g.run({ type: 'profile.update', patch: { avatar } }) && undefined, {
    ...DEFAULT_AVATAR,
    hair: 'curly' as const,
  });
  await openJoining(kid, code);
  await touch(kid, 'pairing-join-child');
  await touch(kid, 'pairing-yes');
  await expect(at(kid, 'pairing-faces')).toBeVisible();
  await kid.reopen();
  await kid.settled(800);
  const { player } = await kid.state();
  say('closed on "Who do you want to be?":', await page(kid), player.profile.avatar.hair, player.guest);
  await mum.page.waitForTimeout(1_500);
  say('mum hears', await page(mum), '|', (await words(mum)).slice(0, 120));
});

test('eyes 8: somebody came in at the last moment', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(200_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum);
  await openPairing(mum, { kid: child.id });
  const code = await readAloud(mum);
  await mum.do((g) => g.offline(true));
  const kid = await anotherPhone({ as: 'new' });
  await pair(kid, { code });
  await mum.do((g) => g.passTime(11 * 60_000));
  await isSeen(mum, 'This code is asleep');
  await mum.do((g) => g.offline(false));
  await mum.page.waitForTimeout(500);
  if (await at(mum, 'pairing-new-code').count()) await touch(mum, 'pairing-new-code');
  await mum.page.waitForTimeout(8_000);
  say('after "New code":', await page(mum), '|', (await words(mum)).slice(0, 200));
});

test('eyes 9: what a child of five hears', async ({ game: kid, anotherPhone }) => {
  test.setTimeout(200_000);
  const spoken = await listen(kid);
  await kid.open({ age: 'little' });
  await kid.do((g, avatar) => {
    g.run({ type: 'profile.update', patch: { avatar } });
    g.stores.device.getState().change({ readAloud: true });
  }, { ...DEFAULT_AVATAR, hair: 'curly' as const });
  const mum = await anotherPhone();
  await signUp(mum);
  const child = await addKid(mum, { ageBand: 'little' });
  await openJoining(kid, child.code);
  await kid.settled(500);
  await touch(kid, 'pairing-join-child');
  await kid.settled(500);
  const before = (await spoken()).length;
  await touch(kid, 'pairing-yes');
  await expect(at(kid, 'pairing-faces')).toBeVisible();
  await kid.settled(900);
  say('on "Who do you want to be?" it said', JSON.stringify((await spoken()).slice(before)));
  await touch(kid, 'pairing-theirs');
  await kid.settled(900);
  say('and after the choice', JSON.stringify((await spoken()).slice(before)), await page(kid));
});

test('eyes 10: every page on a phone that folds', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(300_000);
  const folds = { also: ['closed', 'book', 'square', 'wide'] as ('closed' | 'book' | 'square' | 'wide')[], languages: ['es'] as 'es'[] };
  await mum.open();
  await signUp(mum);
  await openPairing(mum);
  await mum.settled(4_000);
  await mum.picture('fold-who-first', folds);
  await touch(mum, 'pairing-add');
  await mum.picture('fold-age', folds);
  await touch(mum, 'pairing-age-kid');
  await mum.picture('fold-face', folds);
  await touch(mum, 'next');
  for (const box of [boxes(mum).first(), boxes(mum).last()]) await box.click();
  await at(mum, 'pairing-not-now').scrollIntoViewIfNeeded();
  await mum.picture('fold-consent', folds);
  await touch(mum, 'pairing-agree');
  await expect(at(mum, 'pairing-letters')).toBeVisible();
  await mum.picture('fold-code', folds);
  const code = await readAloud(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await kid.do((g, avatar) => g.run({ type: 'profile.update', patch: { avatar } }) && undefined, {
    ...DEFAULT_AVATAR,
    hair: 'curly' as const,
  });
  await openJoining(kid);
  await kid.picture('fold-join', folds);
  await touch(kid, 'pairing-join-child');
  await kid.picture('fold-read', folds);
  await kid.do((g, text) => g.scan(text), link(code));
  await expect(at(kid, 'pairing-check')).toBeVisible();
  await kid.picture('fold-check', folds);
  await touch(kid, 'pairing-yes');
  await expect(at(kid, 'pairing-faces')).toBeVisible();
  await kid.picture('fold-faces', folds);
  await touch(kid, 'pairing-theirs');
  await expect(at(mum, 'pairing-here')).toBeVisible();
  await mum.picture('fold-here', folds);
  await touch(mum, 'done');
  await expect(at(mum, 'pairing-child')).toBeVisible();
  await mum.settled(1_000);
  await mum.picture('fold-who', folds);
});
