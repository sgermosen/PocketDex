/** A second phone comes to the table. The phone of a grown-up says yes for a child and shows a code; the new phone reads it. */
import { randomUUID } from 'node:crypto';
import type { CreateKidRequest } from '@game/core';
import { DEFAULT_AVATAR, FAMILY_CHAIRS, nickname, ONBOARDED_FLAG } from '@game/core';
import type { Locator } from '@playwright/test';
import { decodeQR } from 'qr/decode.js';
import type { GameControls } from '../apps/mobile/src/debug/controls.ts';
import { LEGAL } from '../apps/mobile/src/generated/legal.ts';
import { belowTheEdge } from './support/bars.ts';
import { front } from './support/everybody.ts';
import { addKid, inRealTime, pair, signUp } from './support/family.ts';
import { complaints, THUMB, torn, unreachable } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { makeFriends } from './support/journey.ts';
import { tremble } from './support/tremble.ts';
import { listen as hear } from './support/voice.ts';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();
const boxes = (game: Game): Locator => game.page.getByRole('checkbox').filter({ visible: true });

async function openPairing(game: Game, params?: { kid?: string; add?: true }): Promise<void> {
  await game.do((g, wish) => {
    g.grownUp('yes');
    g.nav.push('pairPhone', wish);
  }, params);
  await game.at('pairPhone');
}
/** `code`: the camera of the phone has read it, before anybody has opened the game. */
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
/** As two people do it: one reads the letters aloud. */
async function readAloud(game: Game): Promise<string> {
  const letters = await at(game, 'pairing-letters').getAttribute('aria-label');
  return letters!.replace(/[^A-Z0-9]/g, '');
}
const link = (code: string): string => `mirabrilla://join?code=${code}`;
/** What another phone finds in the picture on this screen. Android phones look for it with the same decoder (`read-code.ts`), again and again. */
async function throughCamera(game: Game): Promise<string> {
  const picture = game.page.getByRole('img', { name: 'The code as a picture' }).filter({ visible: true });
  let found = '';
  await expect(async () => {
    const photo = (await picture.screenshot()).toString('base64');
    const points = await game.page.evaluate(async (png) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const { width, height } = image;
      const pen = new OffscreenCanvas(width, height).getContext('2d')!;
      pen.drawImage(image, 0, 0);
      return { data: pen.getImageData(0, 0, width, height).data, width, height };
    }, photo);
    found = decodeQR(points);
  }).toPass({ timeout: 30_000 });
  return found;
}
/** The phone shows another app for so long, for example the mails, and then the game again. */
async function lookAway(game: Game, ms = 0): Promise<void> {
  const show = (state: 'hidden' | 'visible'): Promise<void> =>
    game.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: now });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await show('hidden');
  if (ms > 0) await game.do((g, time) => g.passTime(time), ms);
  await show('visible');
}
/** Everything that the page of a new account asks for, from its first word to its last button. */
async function fillIn(game: Game): Promise<void> {
  await touch(game, 'account-next');
  await at(game, 'account-year').fill('1983');
  await touch(game, 'account-next');
  await at(game, 'account-email').fill(`${randomUUID()}@family.test`);
  await at(game, 'account-password').fill('three little lanterns');
  await touch(game, 'account-next');
  await boxes(game).first().click();
  await touch(game, 'account-create');
}
/** Whoever invites another grown-up says the own password first. */
async function tellPassword(game: Game, password = 'three little lanterns'): Promise<void> {
  await at(game, 'account-password').fill(password);
  await touch(game, 'pairing-show-code');
}
/** The letter for whoever has forgotten the password. Its link opens in a browser, too. */
async function chooseAnother(game: Game, email: string, password: string): Promise<void> {
  const find = (): string | undefined => /https?:\/\/\S+\/link\/reset#\S+/.exec(game.mail(email))?.[0];
  await expect.poll(find).toBeDefined();
  const browser = await game.page.context().newPage();
  await browser.goto(find()!);
  await browser.getByLabel('New password').fill(password);
  await browser.getByRole('button', { name: 'Save password' }).click();
  await expect(browser.getByText('Your new password is saved.')).toBeVisible();
  await browser.close();
}
/** The link opens in a browser. */
async function openLetter(game: Game, email: string): Promise<void> {
  const letter = /https?:\/\/\S+#\S+/.exec(game.mail(email))![0];
  const browser = await game.page.context().newPage();
  const confirmed = browser.waitForResponse((reply) => reply.url().endsWith('/v1/auth/verify-email') && reply.ok());
  await browser.goto(letter);
  await browser.getByRole('button', { name: 'This is my address' }).click();
  await confirmed;
  await browser.close();
}
/** Everything that this phone asks the server about children, from now on. */
function listen(game: Game): CreateKidRequest[] {
  const asked: CreateKidRequest[] = [];
  game.page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/v1/family/kids')) asked.push(request.postDataJSON());
  });
  return asked;
}
/** No word is cut or torn, and every button can be reached, also when it takes some scrolling. */
async function fits(game: Game, page: string): Promise<void> {
  const wrong: string[] = [];
  for (const locale of ['es', 'en'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await game.settled(350);
    wrong.push(
      ...(await complaints(game.page, THUMB)),
      ...(await torn(front(game))),
      ...(await unreachable(front(game))),
    );
  }
  expect(wrong, page).toEqual([]);
}
/** "Plumpo moves into your garden": what the game says by itself goes by, and the page below it is what counts. */
const notesAreGone = (game: Game): Promise<void> =>
  expect(async () => {
    for (const pause of [500, 0]) {
      expect(await game.page.getByTestId('toast').count()).toBe(0);
      await game.page.waitForTimeout(pause);
    }
  }).toPass({ timeout: 40_000 });
const children = (game: Game) =>
  game.do((g) => (g.stores.session.getState().family?.members ?? []).filter((one) => one.role === 'kid'));

test('first an account, then an opened letter, then the question who plays', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open();
  await inRealTime(game);
  await openPairing(game);
  await isSeen(game, 'First you need a family account');
  await game.picture('needs-account', { also: ['small', 'tablet'] });
  await touch(game, 'pairing-account');
  await game.at('account');
  await isSeen(game, 'What it is good for');
  await game.do((g) => g.nav.back());

  // the account is made on that page. This one notices it
  const { email } = await signUp(game, { confirmed: false });
  await isSeen(game, 'Please open our letter first');
  await isSeen(game, email);
  await game.picture('letter', { also: ['small', 'tablet'] });
  await touch(game, 'pairing-opened');
  await isSeen(game, 'The link has not arrived with us yet.');
  await touch(game, 'pairing-letter-again');
  await isSeen(game, 'A new letter is on its way.');
  await game.picture('letter-sent', { also: ['small'] });

  // whoever comes back does not have to touch anything
  await openLetter(game, email);
  await lookAway(game);
  await isSeen(game, 'Who will play on the other phone?');
  await expect(at(game, 'pairing-child')).toHaveCount(0);
  await notesAreGone(game);
  await game.picture('who-first', { also: ['small', 'tablet'] });
});

test('whoever looks for our letter longer than the rooms of the grown-ups stay open is led back', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open();
  await inRealTime(game);
  await openPairing(game);
  await touch(game, 'pairing-account');
  await game.at('account');
  const { email } = await signUp(game, { confirmed: false });
  await openLetter(game, email);
  await lookAway(game, 2 * 60_000);
  await isSeen(game, 'Go on with the other phone?');
  await game.at('globe');
  await game.picture('go-on', { also: ['small'] });
  await game.tap('Continue');
  await isSeen(game, 'Who will play on the other phone?');
});

test('nothing leaves the phone before a real yes', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open();
  await signUp(game);
  const asked = listen(game);
  await openPairing(game);
  await touch(game, 'pairing-add');

  await isSeen(game, 'How old is your child?');
  await game.picture('age', { also: ['small', 'tablet'] });
  await touch(game, 'pairing-age-little');

  // two dice, and never anything on a face that has a reason
  const name = async (): Promise<string> => (await at(game, 'pairing-name').textContent())!;
  const first = await name();
  await touch(game, 'pairing-other-name');
  await expect.poll(name).not.toBe(first);
  await touch(game, 'pairing-other-face');
  const chosen = await name();
  await game.picture('face', { also: ['small', 'tablet'] });
  await touch(game, 'next');

  await isSeen(game, /May we keep .+ game safe/);
  await isSeen(game, chosen);
  await game.picture('consent', { also: ['small', 'tablet'] });
  await expect(boxes(game)).toHaveCount(2);
  const agree = at(game, 'pairing-agree');
  await expect(agree).toBeDisabled();
  await boxes(game).first().click();
  await expect(agree).toBeDisabled();

  // whoever goes back has not said yes to anything
  await game.do((g) => g.nav.back());
  expect(await name()).toBe(chosen);
  await touch(game, 'next');
  await expect(game.page.getByRole('checkbox', { checked: true })).toHaveCount(0);

  // the text of the lawyers is one touch away
  await game.tap('Read the whole privacy notice');
  await expect(at(game, 'text-privacy-notice')).toBeVisible();
  await game.do((g) => g.nav.back());

  // no is as good an answer as yes, and it leads somewhere
  await touch(game, 'pairing-not-now');
  await isSeen(game, 'Nothing was stored.');
  await game.picture('not-now', { also: ['small'] });
  expect(asked).toEqual([]);

  await touch(game, 'pairing-add');
  await touch(game, 'pairing-age-kid');
  const other = await name();
  await touch(game, 'next');
  for (const box of [boxes(game).first(), boxes(game).last()]) await box.click();
  await agree.scrollIntoViewIfNeeded();
  await game.picture('consent-ready', { also: ['small', 'tablet'] });
  expect(asked).toEqual([]);

  // two fingers are quicker than one answer
  await agree.dblclick();
  await isSeen(game, `A code for ${other}`);
  expect(asked).toHaveLength(1);
  expect(asked[0]).toEqual({
    nickname: other,
    ageBand: 'kid',
    avatar: expect.objectContaining({ body: 'medium', aid: 'none' }),
    consentVersion: LEGAL.en['parental-consent'].version,
  });
  await game.picture('code', { also: ['small', 'tablet'] });
  await game.do((g) => g.nav.back());
  await isSeen(game, 'No phone yet');
  await game.picture('who', { also: ['small', 'tablet'] });
});

test('two phones find each other through a picture', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(180_000);
  await mum.open();
  await signUp(mum);
  const { id, name } = await addKid(mum);
  await openPairing(mum);
  await touch(mum, 'pairing-child');
  const code = await readAloud(mum);
  const picture = await throughCamera(mum);

  // a phone that has just been unpacked: the second page of the game has a way in
  const kid = await anotherPhone({ as: 'new' });
  await inRealTime(kid);
  await kid.do((g) => {
    g.grownUp('yes');
    g.permit('camera', 'unasked', 'granted');
  });
  for (let touches = 0; touches < 3; touches++) await touch(kid, 'wake');
  await touch(kid, 'welcome-next');
  await kid.picture('already', { also: ['small', 'tablet'] });
  await kid.tap('We already play');
  await isSeen(kid, 'Who will play on this phone?');
  await kid.picture('join', { also: ['small', 'tablet'] });
  await touch(kid, 'pairing-join-child');
  await isSeen(kid, 'Now look at the other phone');
  await kid.picture('read-asks', { also: ['small', 'tablet'] });
  await kid.tap('Open the camera');
  await expect(at(kid, 'code-scanner')).toBeVisible();
  await kid.picture('read', { also: ['small', 'tablet'] });
  expect(await belowTheEdge(kid)).toEqual([]);

  // a box of cereals has a code as well, and so has a friend
  await kid.do((g) => g.scan('https://example.com/cereals'));
  await isSeen(kid, 'This is a different picture.');
  await kid.picture('read-different', { also: ['small'] });

  // a code from yesterday. The phone still points at it when somebody asks for another one, and only a few wrong tries are free
  let sent = 0;
  kid.page.on('request', (request) => {
    if (request.url().endsWith('/v1/auth/pair')) sent += 1;
  });
  const dead = link('BCDFGHJK');
  await kid.do((g, text) => g.scan(text), dead);
  await touch(kid, 'pairing-yes');
  await isSeen(kid, 'It is older than ten minutes');
  await touch(kid, 'pairing-other');
  await expect(at(kid, 'code-scanner')).toBeVisible();
  await kid.do((g, text) => g.scan(text), dead);
  await isSeen(kid, 'This code does not fit. Let the other phone show a new one.');
  await kid.picture('read-same', { also: ['small'] });
  await kid.do((g, text) => g.scan(text), picture);

  // nobody has joined yet: the last touch belongs to a person, who sees the letters of the first phone again
  await isSeen(kid, 'Is this the code on the other phone?');
  expect(await readAloud(kid)).toBe(code);
  expect((await kid.state()).session.status).toBe('guest');
  expect(sent).toBe(1);
  await kid.picture('check', { also: ['small', 'tablet'] });
  // "back" is no trap: a camera that still points at the same picture leads nowhere by itself, and one touch goes on
  await kid.do((g) => g.nav.back());
  await expect(at(kid, 'code-scanner')).toBeVisible();
  await expect(at(kid, 'next')).toHaveCount(0);
  await kid.do((g, text) => g.scan(text), picture);
  await isSeen(kid, 'This is the code from before.');
  await kid.picture('read-before', { also: ['small', 'tablet'] });
  expect(await belowTheEdge(kid)).toEqual([]);
  await touch(kid, 'next');
  await isSeen(kid, 'Is this the code on the other phone?');
  await touch(kid, 'pairing-yes');

  await isSeen(kid, `Hello, ${name}!`);
  await kid.picture('hello', { also: ['small', 'tablet'] });
  expect((await kid.state()).session).toMatchObject({ status: 'signedIn', role: 'kid', playerId: id });
  await kid.tap('Let’s go!');
  // the welcome goes on with the keeper: the age is known
  await kid.at('welcome');
  await expect(at(kid, 'keeper-done')).toBeVisible();

  // the first phone has noticed it by itself. Whoever listens to the screen hears the name once, and not a second time for the picture
  await isSeen(mum, `${name} sits at the table`);
  await expect(mum.page.getByRole('img', { name })).toHaveCount(0);
  await mum.picture('here', { also: ['small', 'tablet'] });
  await touch(mum, 'done');
  await isSeen(mum, 'Has 1 phone already');
});

test('somebody types the code, and the game of this phone comes along', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(180_000);
  await mum.open();
  await signUp(mum);
  const { id, name } = await addKid(mum, { ageBand: 'little' });
  await openPairing(mum, { kid: id });
  const code = await readAloud(mum);

  const kid = await anotherPhone({ age: 'little' });
  const curls = { ...DEFAULT_AVATAR, hair: 'curly' as const, color: '#27aca0' };
  await kid.do((g, avatar) => {
    g.run({ type: 'profile.update', patch: { avatar } });
    g.stores.device.getState().change({ readAloud: false });
  }, curls);
  await makeFriends(kid, ['plumpo']);
  const { nickname: before } = (await kid.state()).player.profile;
  await openJoining(kid);
  await kid.do((g) => g.permit('camera', 'denied'));
  await touch(kid, 'pairing-join-child');
  await isSeen(kid, 'Or type the letters');
  await notesAreGone(kid);
  await kid.picture('read-locked', { also: ['small'] });

  // the smallest phones have room for one way at a time: a button leads to the field, and "back" to the camera
  const field = at(kid, 'pairing-typed');
  const { width, height } = kid.page.viewportSize()!;
  await expect(field).toBeVisible();
  await kid.page.setViewportSize(SIZES.small);
  await expect(field).toHaveCount(0);
  await touch(kid, 'pairing-type');
  await expect(field).toBeFocused();
  await expect(kid.text('The camera is locked for this app.')).toHaveCount(0);
  const keys = 216;
  await kid.do((g, points) => g.keyboard(points), keys);
  const lowerEdge = async (): Promise<number> => {
    const box = (await field.boundingBox())!;
    return box.y + box.height;
  };
  await expect.poll(lowerEdge).toBeLessThanOrEqual(SIZES.small.height - keys);
  await kid.picture('type');
  await kid.do((g) => g.keyboard(0));
  await kid.do((g) => g.nav.back());
  await isSeen(kid, 'The camera is locked for this app.');
  await kid.page.setViewportSize({ width, height });

  // the keyboard of a browser makes the window itself as small as such a phone. The field in which somebody types stays
  await field.focus();
  await kid.page.setViewportSize({ width, height: height - 300 });
  await expect(kid.text('The camera is locked for this app.')).toHaveCount(0);
  await expect(field).toBeFocused();
  await kid.page.setViewportSize({ width, height });
  await isSeen(kid, 'The camera is locked for this app.');

  await field.fill('BC0');
  await isSeen(kid, 'There is no 0 in our codes.');
  await kid.picture('read-stray', { also: ['small'] });
  await field.fill('BCDF-GHJ');
  await expect(kid.text('A code has eight letters')).toHaveCount(0);
  await field.press('Enter');
  await isSeen(kid, 'A code has eight letters, and here are 7.');
  await field.fill('BCDF-GHJKM');
  await isSeen(kid, 'A code has eight letters, and here are 9.');
  // small letters and a dash are fine. The last letter leads on, but nobody joins by that
  await field.fill('bcdf-ghjk');
  await isSeen(kid, 'Is this the code on the other phone?');
  await isSeen(kid, 'What was found here comes along.');
  await kid.picture('check-guest', { also: ['small', 'tablet'] });
  // whoever compares the letters and sees a wrong one goes back to them
  await touch(kid, 'pairing-other');
  await expect(field).toHaveValue('bcdf-ghjk');
  await touch(kid, 'next');
  await touch(kid, 'pairing-yes');
  await isSeen(kid, 'This code does not fit');
  await isSeen(kid, 'Is every letter the same on the other phone?');
  await kid.picture('wrong', { also: ['small', 'tablet'] });
  await touch(kid, 'pairing-other');
  // one misread letter costs one letter and not all eight, and the same code does not go to the server once more
  await expect(field).toHaveValue('bcdf-ghjk');
  await isSeen(kid, 'This code does not fit');
  await expect(at(kid, 'next')).toHaveCount(0);
  await field.press('Enter');
  await expect(at(kid, 'pairing-read')).toBeVisible();
  await kid.picture('read-wrong', { also: ['small'] });
  await field.fill(`${code.slice(0, 4)} ${code.slice(4)}`.toLowerCase());
  await touch(kid, 'pairing-yes');

  // two pictures of the same child
  await isSeen(kid, 'Who do you want to be?');
  await kid.picture('faces', { also: ['small', 'tablet'] });
  // this phone sits at the table already: there is no way back, only a choice
  await kid.do((g) => g.nav.back());
  await touch(kid, 'pairing-mine');
  await isSeen(kid, `Hello, ${before}!`);
  await kid.tap('Let’s go!');
  await kid.at('globe');
  const { player, session, device } = await kid.state();
  expect(session).toMatchObject({ role: 'kid', playerId: id });
  expect(player).toMatchObject({ guest: false, profile: { nickname: before, avatar: curls } });
  expect(Object.values(player.creatures)).toEqual([expect.objectContaining({ speciesId: 'plumpo' })]);
  expect(player.flags[ONBOARDED_FLAG]).toBeTruthy();
  // whoever is four to six years old hears everything
  expect(device.settings.readAloud).toBe(true);
  // the door of the grown-ups is closed again
  expect(await kid.do((g) => g.stores.device.getState().parentUntil)).toBe(0);

  await isSeen(mum, `${name} sits at the table`);
  await touch(mum, 'done');
  await mum.at('globe');
});

test('a second grown-up needs another code, and an address of their own', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  await openPairing(mum);
  await touch(mum, 'pairing-invite');
  await tellPassword(mum);
  await isSeen(mum, 'A code for a grown-up');
  const code = await readAloud(mum);
  await mum.picture('code-grown-up', { also: ['small'] });

  // on the way of a child this code does not fit
  const dad = await anotherPhone();
  await openJoining(dad, code);
  await touch(dad, 'pairing-join-child');
  await touch(dad, 'pairing-yes');
  await isSeen(dad, 'it is one for a grown-up');
  await dad.do((g) => g.nav.back());
  await isSeen(dad, 'Now look at the other phone');
  await dad.do((g) => g.nav.back());

  // the other answer leads to the same page, and from there to the address and the password
  await dad.do((g) => g.permit('camera', 'unasked', 'granted'));
  await touch(dad, 'pairing-join-grown-up');
  await isSeen(dad, 'I have an account');
  await dad.picture('read-grown-up-asks', { also: ['small'] });
  await dad.tap('Open the camera');
  await expect(at(dad, 'code-scanner')).toBeVisible();
  await dad.picture('read-grown-up', { also: ['small'] });
  // nobody has to scroll to find out that there is another way in
  await expect(at(dad, 'pairing-login')).toBeVisible();
  expect(await belowTheEdge(dad)).toEqual([]);
  await dad.do((g, text) => g.scan(text), link(code));
  await dad.at('account');
  await isSeen(dad, 'You take a chair in the family that gave you this code.');
  // whoever comes back from there wants another way, and the camera still points at the code
  await dad.do((g) => g.nav.back());
  await expect(at(dad, 'code-scanner')).toBeVisible();
  await dad.do((g, text) => g.scan(text), link(code));
  await isSeen(dad, 'This is the code from before.');
  await dad.at('joinFamily');
  await dad.picture('read-grown-up-before', { also: ['small'] });
  await expect(at(dad, 'pairing-login')).toBeVisible();
  // only typing may wait below the edge: the camera has just shown that it works
  expect((await belowTheEdge(dad)).filter((way) => !way.startsWith('pairing-type '))).toEqual([]);
  await touch(dad, 'next');
  await dad.at('account');
  await fillIn(dad);
  await expect(at(mum, 'pairing-here')).toBeVisible();
  expect(await mum.do((g) => g.stores.session.getState().family?.members.length)).toBe(2);

  // that page speaks of a letter. Behind it somebody says welcome, and not that this is the wrong phone
  await expect.poll(async () => (await dad.state()).session.status).toBe('signedIn');
  const { nickname: name } = (await dad.state()).player.profile;
  await dad.do((g) => g.nav.back());
  await isSeen(dad, `Hello, ${name}!`);
  await expect(at(dad, 'pairing-at-table')).toHaveCount(0);
  await dad.picture('seated', { also: ['small', 'tablet'] });
  await touch(dad, 'done');
  await dad.at('globe');
  // whoever opens it again holds the wrong one of two phones
  await openJoining(dad);
  await isSeen(dad, /^This phone sits at the table of/);
});

test('a phone that lies around invites nobody: another grown-up may do everything, so the password comes first', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  let asked = 0;
  mum.page.on('request', (request) => {
    if (request.url().endsWith('/v1/family/invite')) asked += 1;
  });
  await openPairing(mum);
  await touch(mum, 'pairing-invite');
  await isSeen(mum, 'First your password');
  await mum.picture('password', { also: ['small', 'tablet'] });
  // the button shows what it waits for
  await touch(mum, 'pairing-show-code');
  await expect(at(mum, 'account-password')).toBeFocused();
  expect(asked).toBe(0);
  await tellPassword(mum, 'whoever finds this phone');
  await isSeen(mum, 'That is not the password of this account.');
  await expect(at(mum, 'account-password')).toHaveValue('');
  await expect(at(mum, 'pairing-letters')).toHaveCount(0);
  await mum.picture('password-wrong', { also: ['small', 'tablet'] });
  // now somebody needs the way to a new one, so nobody has to look for it
  await expect(at(mum, 'pairing-forgot')).toBeVisible();
  expect(await belowTheEdge(mum)).toEqual([]);

  // after a broken connection nobody types it all again
  await mum.do((g) => g.offline(true));
  await tellPassword(mum);
  await isSeen(mum, 'The postman is asleep.');
  await expect(at(mum, 'account-password')).toHaveValue('three little lanterns');
  await mum.do((g) => g.offline(false));
  await at(mum, 'account-password').press('Enter');
  const old = await readAloud(mum);

  await mum.do((g) => g.passTime(11 * 60_000));
  await isSeen(mum, 'For a new one we ask for your password once more.');
  await mum.picture('over-grown-up', { also: ['small'] });
  await inRealTime(mum);
  await touch(mum, 'pairing-new-code');
  await isSeen(mum, 'First your password');
  await expect(at(mum, 'account-password')).toHaveValue('');
  // the clock of the server decides: somebody still comes in with the first code while the second one is on its way
  let go = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    go = resolve;
  });
  await mum.page.route('**/v1/family/invite', async (route) => {
    await held;
    await route.continue();
  });
  await tellPassword(mum);
  const aunt = await anotherPhone();
  await inRealTime(aunt);
  await aunt.do((g, me) => g.stores.session.getState().register({ ...me, birthYear: 1983 }), {
    email: `${randomUUID()}@family.test`,
    password: 'three little lanterns',
    familyCode: old,
  });
  await expect(at(mum, 'pairing-here')).toBeVisible();
  const second = mum.page.waitForResponse((reply) => reply.url().endsWith('/v1/family/invite') && reply.ok());
  go();
  await second;
  await mum.settled(300);
  await expect(at(mum, 'pairing-here')).toBeVisible();
});

test('whoever has forgotten the password gets a letter, and comes back to the code with a new one', async ({
  game: mum,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  const { email } = await signUp(mum);
  await openPairing(mum);
  await touch(mum, 'pairing-invite');
  await at(mum, 'account-password').fill('one of the old ones');
  await touch(mum, 'pairing-forgot');
  await isSeen(mum, 'A letter is on its way to the address of your account.');
  await expect(at(mum, 'account-password')).toHaveValue('');
  await mum.picture('password-letter', { also: ['small'] });
  await at(mum, 'dialog-yes').click();
  const password = 'a new pair of boots';
  await chooseAnother(mum, email, password);

  // a new password ends every session, also this one. The page says so, and leads straight to the fields
  await tellPassword(mum, password);
  await isSeen(mum, 'Come back to the table');
  await mum.picture('come-back', { also: ['small'] });
  await touch(mum, 'pairing-account');
  await at(mum, 'account-email').fill(email);
  await at(mum, 'account-password').fill(password);
  await touch(mum, 'account-login');
  await isSeen(mum, /Welcome back/);
  await at(mum, 'dialog-yes').click();
  await expect(at(mum, 'account-export')).toBeVisible();
  await mum.do((g) => g.nav.back());
  await isSeen(mum, 'First your password');
  await tellPassword(mum, password);
  await expect(at(mum, 'pairing-letters')).toBeVisible();
});

test('a finger that touches everything twice decides nothing on the next page', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  await openPairing(mum);
  // an age lies where "Add a child" was
  await tremble(at(mum, 'pairing-add'), 'pairing-age');
  await mum.settled(300);
  await expect(at(mum, 'pairing-age')).toBeVisible();
  await touch(mum, 'pairing-age-kid');
  // and on a tablet "Not now, play without it" lies where "Next" was
  await mum.page.setViewportSize(SIZES.tablet);
  await tremble(at(mum, 'next'), 'pairing-consent');
  await mum.settled(300);
  await expect(at(mum, 'pairing-consent')).toBeVisible();

  // "Open the camera" lies below "A child": a phone asks for it twice at most, and nobody has read yet what it is for
  const kid = await anotherPhone({ age: 'kid', size: 'tablet' });
  await openJoining(kid);
  await kid.do((g) => g.permit('camera', 'unasked', 'denied'));
  await tremble(at(kid, 'pairing-join-child'), 'pairing-read');
  await kid.settled(300);
  await isSeen(kid, 'Now look at the other phone');
  expect(await kid.do((g) => g.services.camera.status())).toBe('unasked');
});

test('nobody asks for a grown-up while the other phone reads the code', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const { name } = await addKid(mum);
  await openPairing(mum);
  await touch(mum, 'pairing-child');
  const code = await readAloud(mum);
  // their rooms stay open for five minutes, and a code works for ten
  await mum.do((g) => {
    g.grownUp('ask');
    g.stores.device.setState({ parentUntil: g.services.clock.now() + 500 });
  });
  const question = mum.page.getByTestId('grown-up-question');
  const kid = await anotherPhone({ as: 'new' });
  await expect(question).toHaveCount(0);
  await pair(kid, { code });
  await isSeen(mum, `${name} sits at the table`);
  await expect(question).toHaveCount(0);
  // whoever goes on is asked
  await touch(mum, 'done');
  await expect(question).toBeVisible();
  await mum.page.getByTestId('grown-up-cancel').click();
  await mum.at('globe');
});

test('a child who cannot read hears the question about the two faces, and stays who it is until it answers', async ({
  game: kid,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  const spoken = await hear(kid);
  await kid.open({ age: 'little' });
  const curls = { ...DEFAULT_AVATAR, hair: 'curly' as const };
  await kid.do((g, avatar) => {
    g.run({ type: 'profile.update', patch: { avatar } });
    g.stores.device.getState().change({ readAloud: false });
  }, curls);
  const { nickname: before } = (await kid.state()).player.profile;
  const mum = await anotherPhone();
  await signUp(mum);
  const { code } = await addKid(mum, { ageBand: 'little' });
  await openJoining(kid, code);
  await touch(kid, 'pairing-join-child');
  await touch(kid, 'pairing-yes');
  await isSeen(kid, 'Who do you want to be?');
  await expect.poll(async () => (await spoken()).at(-1)).toBe('Who do you want to be?');

  // a battery is empty right now
  await kid.reopen();
  await kid.at('globe');
  expect((await kid.state()).player).toMatchObject({ guest: false, profile: { nickname: before, avatar: curls } });
});

test('a code gets old without any hurry, and a new one is one touch away', async ({ game, anotherPhone }) => {
  test.setTimeout(150_000);
  await game.open();
  await signUp(game);
  const { id, name } = await addKid(game);
  await openPairing(game, { kid: id });
  const old = await readAloud(game);
  await isSeen(game, /^Works until \d/);
  // this page has slept behind another one, and the other phone may be reading right now
  await game.do((g) => g.nav.push('gallery', { page: 'type' }));
  await game.at('gallery');
  await game.do((g) => g.nav.back());
  expect(await readAloud(game)).toBe(old);

  await game.do((g) => g.passTime(11 * 60_000));
  await isSeen(game, 'This code is asleep');
  await game.picture('over', { also: ['small', 'tablet'] });
  await inRealTime(game);
  await touch(game, 'pairing-new-code');
  await expect(at(game, 'pairing-letters')).toBeVisible();
  const second = await readAloud(game);
  expect(second).not.toBe(old);

  // somebody comes in with it at the last moment, and this phone does not hear of it
  await game.page.route('**/v1/sessions', (route) => route.abort('connectionreset'));
  const kid = await anotherPhone({ as: 'new' });
  await pair(kid, { code: second });
  await game.do((g) => g.passTime(11 * 60_000));
  await isSeen(game, 'This code is asleep');
  await game.page.unroute('**/v1/sessions');
  // who has come is said before there is a code for one more phone
  await touch(game, 'pairing-new-code');
  await isSeen(game, `${name} sits at the table`);
});

test('when an answer gets lost, no child is added twice', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open();
  await signUp(game);
  // the server hears it, and its answer falls into a hole
  let lost = 0;
  await game.page.route('**/v1/family/kids', async (route) => {
    if (route.request().method() !== 'POST' || lost > 0) return route.continue();
    lost += 1;
    await route.fetch();
    // whoever went away now would never hear what became of it
    await game.do((g) => g.nav.back());
    await route.abort('connectionreset');
  });
  await openPairing(game, { add: true });
  await touch(game, 'pairing-age-tween');
  await touch(game, 'next');
  for (const box of [boxes(game).first(), boxes(game).last()]) await box.click();
  await touch(game, 'pairing-agree');
  await isSeen(game, /^A code for /);
  expect(lost).toBe(1);
  expect(await children(game)).toHaveLength(1);
});

test('without a network, with a full table, and on the wrong phone everybody hears what to do', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open();
  await signUp(game);
  const { id } = await addKid(game);
  await game.do((g) => g.offline(true));
  await openPairing(game, { kid: id });
  await isSeen(game, 'The postman is asleep.');
  await game.picture('offline', { also: ['small'] });
  await game.do((g) => g.offline(false));
  await touch(game, 'pairing-again');
  await expect(at(game, 'pairing-letters')).toBeVisible();

  // the same phone reads its own code
  await openJoining(game);
  await isSeen(game, /^This phone sits at the table of/);
  await game.picture('at-table', { also: ['small', 'tablet'] });
  // the page with the code would become the same list as the next one, and both can be seen while one slides over the other
  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');

  const names = Array.from({ length: FAMILY_CHAIRS.kid + FAMILY_CHAIRS.adult }, (_, i) => nickname(i * 977 + 5));
  const fill = (g: GameControls, all: string[]): void => {
    const { family, playerId } = g.stores.session.getState();
    const me = family!.members.find((one) => one.playerId === playerId)!;
    const members = all.map((one, i) => ({
      ...me,
      nickname: one,
      playerId: i === 0 ? me.playerId : `${i}`,
      ...(i < 4 ? {} : { role: 'kid' as const, ageBand: 'kid' as const }),
    }));
    g.stores.session.setState({ family: { ...family!, members } });
  };
  // the server knows better, so it is not asked while the table is full
  await game.do((g) => g.offline(true));
  await game.do(fill, names);
  // "Add a child" on the page of the account leads here as well. Nobody fills in three pages for a chair that is not there
  await openPairing(game, { add: true });
  await isSeen(game, 'All 8 chairs for children are taken.');
  await game.at('pairPhone');
  await at(game, 'pairing-invite').scrollIntoViewIfNeeded();
  await game.picture('full', { also: ['small', 'tablet'] });

  // the phone of a child cannot bring anybody
  await game.do((g) => g.stores.session.setState({ role: 'kid' }));
  await isSeen(game, 'This works on the phone of a grown-up');
  await game.picture('not-here', { also: ['small', 'tablet'] });
  await touch(game, 'done');
});

test('a child whose phone was disconnected comes back to its own chair, with everything from the time in between', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, child);
  // somebody at the table has removed the wrong phone
  await mum.do(async (g, id) => {
    const { net } = g.services;
    const phone = (await net.call('GET /v1/sessions')).find((one) => one.playerId === id)!;
    await net.call('DELETE /v1/sessions/:id', { params: { id: phone.id } });
  }, child.id);
  // the child goes on playing, and nothing of it reaches the server
  const name = nickname(4711);
  await kid.do((g, to) => {
    g.run({ type: 'profile.update', patch: { nickname: to } });
    return g.stores.game.getState().syncNow();
  }, name);
  await expect.poll(async () => (await kid.state()).session.problem).toBe('expired');

  // nobody asks who it is
  await openJoining(kid);
  await isSeen(kid, 'Everything on this phone is still there.');
  await kid.picture('read-again', { also: ['small'] });
  await openPairing(mum, { kid: child.id });
  const code = await readAloud(mum);
  await at(kid, 'pairing-typed').fill(code);
  await isSeen(kid, 'Is this the code on the other phone?');
  await isSeen(kid, 'Everything on this phone is still there.');
  // on the smallest phone "back" leads to the field, and from there to the camera. What it has seen stands on the screen without scrolling
  await kid.page.setViewportSize(SIZES.small);
  await kid.do((g) => g.nav.back());
  await expect(at(kid, 'pairing-typed')).toHaveValue(code);
  await kid.do((g) => g.nav.back());
  await expect(at(kid, 'code-scanner')).toBeVisible();
  await kid.do((g, text) => g.scan(text), link(code));
  await expect(kid.text('This is the code from before.')).toBeInViewport({ ratio: 1 });
  await kid.picture('read-again-before');
  await kid.page.setViewportSize(SIZES.phone);
  await touch(kid, 'next');
  await touch(kid, 'pairing-yes');
  await isSeen(kid, `Hello, ${name}!`);
  expect((await kid.state()).session).toMatchObject({ problem: null, playerId: child.id });
  await expect(at(mum, 'pairing-here')).toBeVisible();
  await mum.do((g) => g.stores.session.getState().refresh());
  expect((await children(mum))[0]).toMatchObject({ playerId: child.id, nickname: name });
});

test('two people with weak eyes find each other: the largest letters and big buttons on the smallest phones', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(240_000);
  const eyes = { size: 'small', letters: 2 } as const;
  const help = (game: Game): Promise<void> =>
    game.do((g) => {
      g.stores.device.getState().change({ bigButtons: true, leftHanded: true, calmMotion: true });
    });
  await mum.open(eyes);
  await help(mum);
  await openPairing(mum);
  await fits(mum, 'the way to an account');
  // this also sets the clock right while the page is open. The question "Go on with the other phone?" must not come over it
  const { email } = await signUp(mum, { confirmed: false });
  await isSeen(mum, 'Please open our letter first');
  await isSeen(mum, email);
  await fits(mum, 'our letter');
  await openLetter(mum, email);
  await touch(mum, 'pairing-opened');
  await isSeen(mum, 'Who will play on the other phone?');
  await notesAreGone(mum);
  await fits(mum, 'who plays');
  await mum.picture('large-who', { languages: ['es'] });
  await touch(mum, 'pairing-add');
  await fits(mum, 'the age');
  await mum.picture('large-age', { languages: ['es'] });
  await touch(mum, 'pairing-age-little');
  await fits(mum, 'name and face');
  await touch(mum, 'next');
  await fits(mum, 'the consent');
  for (const box of [boxes(mum).first(), boxes(mum).last()]) await box.click();
  await touch(mum, 'pairing-agree');
  await expect(at(mum, 'pairing-letters')).toBeVisible();
  await fits(mum, 'the code');
  const code = await readAloud(mum);
  expect(await throughCamera(mum)).toBe(link(code));
  const { nickname: name, avatar } = (await children(mum))[0]!;

  const kid = await anotherPhone({ age: 'kid', ...eyes });
  await help(kid);
  await kid.do(
    (g, avatar) => {
      g.run({ type: 'profile.update', patch: { avatar } });
    },
    { ...DEFAULT_AVATAR, hair: 'curly' as const },
  );
  await makeFriends(kid, ['plumpo']);
  await openJoining(kid);
  await kid.do((g) => g.permit('camera', 'unasked', 'granted'));
  await notesAreGone(kid);
  await fits(kid, 'who joins');
  await touch(kid, 'pairing-join-grown-up');
  await fits(kid, 'the invitation of a grown-up');
  await kid.do((g) => g.nav.back());
  await touch(kid, 'pairing-join-child');
  await fits(kid, 'the window before the camera');
  await kid.picture('large-read', { languages: ['es'] });
  await touch(kid, 'pairing-type');
  await fits(kid, 'the field for the letters');
  await at(kid, 'pairing-typed').fill('BC0');
  await fits(kid, 'a letter that is in no code');
  await kid.picture('large-type', { languages: ['es'] });
  await at(kid, 'pairing-typed').fill('BCDFGHJK');
  await touch(kid, 'pairing-yes');
  await isSeen(kid, 'This code does not fit');
  await fits(kid, 'a code with a wrong letter');
  await kid.picture('large-wrong', { languages: ['es'] });
  await touch(kid, 'pairing-other');
  await fits(kid, 'the field with the wrong letter');
  await at(kid, 'pairing-typed').fill(code);
  await fits(kid, 'the code once more');
  await touch(kid, 'pairing-yes');
  await isSeen(kid, 'Who do you want to be?');
  await fits(kid, 'two faces');
  await kid.picture('large-faces', { languages: ['es'] });
  await touch(kid, 'pairing-theirs');
  await isSeen(kid, `Hello, ${name}!`);
  expect((await kid.state()).player.profile).toMatchObject({ nickname: name, avatar });
  await expect(at(mum, 'pairing-here')).toBeVisible();
  await fits(mum, 'somebody is here');
  await touch(mum, 'done');
  await expect(at(mum, 'pairing-child')).toBeVisible();
  await fits(mum, 'who plays, with a child');
});
