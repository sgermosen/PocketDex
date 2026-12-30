/** The door to everything that grown-ups and children do together: coming, the first letter, managing, and leaving. */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Route } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import { front } from './support/everybody.ts';
import { addKid, inRealTime, invite, joinAsGrownUp, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { makeFriends } from './support/journey.ts';
import { choosePassword, lookAway, openLetter, resetLink } from './support/letters.ts';
import { root } from './support/ports.mjs';

const PASSWORD = 'four sleepy teapots';
const newAddress = (): string => `teapot.${randomUUID().slice(0, 13)}@family.test`;
const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const write = (game: Game, id: string, text: string): Promise<void> => at(game, id).fill(text);
const answer = (game: Game, yes: boolean): Promise<void> =>
  game.page.getByTestId(yes ? 'dialog-yes' : 'dialog-no').click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();

async function openAccount(game: Game, step?: 'register' | 'login' | 'manage'): Promise<void> {
  await game.do((g, wish) => {
    g.grownUp('yes');
    g.nav.push('account', wish ? { step: wish } : undefined);
  }, step);
  await game.at('account');
}
interface Person {
  email: string;
  password?: string;
  year?: string;
}
/** From the first page to the last button, as a person does it. */
async function fillIn(game: Game, { email, password = PASSWORD, year = '1985' }: Person): Promise<void> {
  await touch(game, 'account-next');
  await write(game, 'account-year', year);
  await touch(game, 'account-next');
  await write(game, 'account-email', email);
  await write(game, 'account-password', password);
  await touch(game, 'account-next');
  await game.page.getByRole('checkbox').click();
  await touch(game, 'account-create');
}
async function signIn(game: Game, email: string, password: string): Promise<void> {
  await write(game, 'account-email', email);
  await write(game, 'account-password', password);
  await touch(game, 'account-login');
}
const session = async (game: Game) => (await game.state()).session;
/** The picture of a person stands beside their name in words. So it is silent, and nobody hears the name twice. */
async function namesAreSaidOnce(game: Game): Promise<void> {
  const { player, session: own } = await game.state();
  const names = own.family?.members.map(({ nickname }) => nickname) ?? [];
  for (const name of [player.profile.nickname, ...names])
    await expect(front(game).getByRole('img', { name })).toHaveCount(0);
}
/** On the page "Delete": the question what a new password does comes first, and then the letter. */
async function askForLetter(game: Game): Promise<void> {
  await touch(game, 'account-forgot');
  await answer(game, true);
  await isSeen(game, /^(A letter is on its way|Una carta va en camino)\./);
}
/** The keyboard of the smallest phone, with its row of suggestions. */
const KEYBOARD = 260;
/** Where something begins and ends on the smallest phone, and whether all of it stands above the keyboard. */
async function edges(one: Locator): Promise<{ upper: number; lower: number; within: boolean }> {
  const { y, height } = (await one.boundingBox())!;
  return { upper: y, lower: y + height, within: y >= 0 && y + height <= SIZES.small.height - KEYBOARD };
}

test('registering asks one thing after the other and says first what is stored', async ({ game }) => {
  await game.open();
  await inRealTime(game);
  await openAccount(game);
  await isSeen(game, 'Without an account everything works');
  await game.picture('choose', { also: ['small', 'tablet'] });

  await touch(game, 'account-make');
  await isSeen(game, 'What we store');
  await game.picture('register-1-why', { also: ['small', 'tablet'] });
  // many people touch everything twice. The second touch is no answer to a question that they have not seen
  await at(game, 'account-next').dblclick();

  // nothing is filled in, and nothing says which answer is the right one
  await expect(at(game, 'account-year')).toHaveValue('');
  await expect(game.text('Four digits, please.')).toBeHidden();
  await game.page.waitForTimeout(600);
  await touch(game, 'account-next');
  await isSeen(game, 'Four digits, please.');
  await game.picture('register-2-year', { also: ['small'] });
  await write(game, 'account-year', '1785');
  await isSeen(game, 'That year cannot be right.');
  await write(game, 'account-year', '1985');
  await touch(game, 'account-next');

  await game.page.waitForTimeout(600);
  await touch(game, 'account-next');
  await isSeen(game, 'Something is missing here.');
  await write(game, 'account-email', newAddress());
  await write(game, 'account-password', 'teapot');
  await isSeen(game, '4 more signs and it is long enough.');
  await game.picture('register-3-address', { also: ['small'], languages: ['en', 'es'] });
  await write(game, 'account-password', PASSWORD);
  await isSeen(game, 'That is long enough.');
  await expect(at(game, 'account-password')).toHaveAttribute('type', 'password');
  await touch(game, 'account-eye');
  await expect(at(game, 'account-password')).not.toHaveAttribute('type', 'password');
  await touch(game, 'account-next');

  // the box is empty at first, and nothing goes on without it. Both texts are one touch away
  const box = game.page.getByRole('checkbox');
  await expect(box).toHaveAttribute('aria-checked', 'false');
  await expect(at(game, 'account-create')).toBeDisabled();
  await game.picture('register-4-terms', { also: ['small'] });
  // exactly: the box has both names in its sentence
  await game.page.getByText('Privacy notice', { exact: true }).filter({ visible: true }).click();
  await game.picture('read-privacy', { also: ['small'] });
  await isSeen(game, 'Your position never leaves your phone.');
  await game.at('legal');
  await game.do((g) => g.nav.back());
  await game.at('account');
  await box.click();
  await expect(at(game, 'account-create')).toBeEnabled();

  // "back" goes page by page, forgets nothing, and leaves at the end
  // quicker than the pages are drawn: every touch is one page
  await game.do(async (g) => {
    for (let i = 0; i < 3; i++) {
      g.nav.back();
      // the page has said yes to it, and nothing is drawn yet
      for (let turn = 0; turn < 10; turn++) await null;
    }
  });
  await isSeen(game, 'What we store');
  await game.do((g) => g.nav.back());
  await isSeen(game, 'A family account?');
  await game.do((g) => g.nav.back());
  await game.at('globe');
});

test('every no is kind, and says what to do', async ({ game, anotherPhone }) => {
  const other = await anotherPhone();
  const taken = await signUp(other);

  await game.open();
  await inRealTime(game);
  await openAccount(game, 'register');
  await fillIn(game, { email: taken.email });
  await isSeen(game, 'This address cannot be used.');
  await game.picture('refused-address', { also: ['small'] });
  // whatever was wrong: a password is never kept
  await expect(at(game, 'account-password')).toHaveValue('');
  await expect(at(game, 'account-email')).toHaveValue(taken.email);

  await write(game, 'account-email', newAddress());
  await write(game, 'account-password', 'aaaaaaaaaaaaaa');
  await touch(game, 'account-next');
  await touch(game, 'account-create');
  await isSeen(game, 'That password is too easy to guess.');

  await game.do((g) => g.offline(true));
  await write(game, 'account-password', PASSWORD);
  await touch(game, 'account-next');
  await touch(game, 'account-create');
  await isSeen(game, 'The postman is asleep.');
  await game.picture('refused-offline', { also: ['small'] });
  await game.do((g) => g.offline(false));
  expect((await session(game)).status).toBe('guest');
});

test('a child does not get in, and the game goes on', async ({ game }) => {
  await game.open({ age: 'kid' });
  await inRealTime(game);
  for (const visit of ['first', 'second']) {
    await openAccount(game, 'register');
    await fillIn(game, { email: newAddress(), year: '2016' });
    await isSeen(game, 'A grown-up has to do this. The game goes on without an account.');
    if (visit === 'first') await game.picture('not-adult', { also: ['small'] });
    await touch(game, 'account-no');
    await game.at('globe');
  }
  // that a phone has to wait after the second one: apps/server/test/accounts/limits.test.ts. This server is a hundred times more patient
  expect((await session(game)).status).toBe('guest');
});

test('the letter: not opened yet, sent again, and opened in the browser', async ({ game }) => {
  await game.open();
  await inRealTime(game);
  const email = newAddress();
  await openAccount(game);
  await touch(game, 'account-make');
  await fillIn(game, { email });
  await isSeen(game, `We have written to ${email}.`);
  // the address of the test is longer than any address of a person
  await game.picture('letter', { also: ['small', 'tablet'] });

  await touch(game, 'account-opened');
  await isSeen(game, 'The link has not arrived with us yet.');
  await touch(game, 'account-letter-again');
  await isSeen(game, 'A new letter is on its way.');
  await game.picture('letter-again');

  // the way out does not wait for a letter
  await touch(game, 'account-more');
  await expect(at(game, 'account-delete')).toBeVisible();
  await touch(game, 'account-to-letter');

  // somebody opens the link and comes back into the app: nobody has to touch anything
  await openLetter(game, email);
  await game.page.evaluate(async () => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise((done) => setTimeout(done, 100));
    }
  });
  await expect(at(game, 'account-delete')).toBeVisible();
  await expect(at(game, 'account-to-letter')).toBeHidden();
  // all the pages that led here are over: one touch on "back" and the game is there
  await game.do((g) => g.nav.back());
  await game.at('globe');
});

test('guest, account, sign out, sign in on another phone: every friend is back, and nobody finds an address', async ({
  game,
  anotherPhone,
}) => {
  const heard: string[] = [];
  game.page.on('console', (message) => heard.push(message.text()));
  await game.open();
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle']);
  await inRealTime(game);
  /** Everything about them except the number, which the server gives anew. */
  const friends = (one: Game) =>
    one.do((g) =>
      Object.values(g.state().player.creatures)
        .map(({ speciesId, level, love, size, prismatic, metAt }) =>
          JSON.stringify([speciesId, level, love, size, prismatic, metAt]),
        )
        .sort(),
    );
  const before = await friends(game);
  expect(before.length).toBeGreaterThanOrEqual(3);

  const email = newAddress();
  await openAccount(game, 'register');
  await fillIn(game, { email });
  await isSeen(game, 'A letter for you');
  expect(await friends(game)).toEqual(before);
  await openLetter(game, email);
  await touch(game, 'account-opened');
  await expect(at(game, 'account-delete')).toBeVisible();
  await game.do((g) => g.save());

  // whoever finds this phone finds neither the address nor the password: not in its storage, not in what it has shown, not in the console
  const kept = await game.do(async (g) => {
    const open = indexedDB.open('game', 1);
    await new Promise((done) => {
      open.onsuccess = done;
    });
    const all = open.result.transaction('items', 'readonly').objectStore('items').getAll();
    await new Promise((done) => {
      all.onsuccess = done;
    });
    return JSON.stringify([all.result, { ...localStorage }, { ...sessionStorage }, g.diary(), g.nav.current]);
  });
  expect(kept).toContain('fortling');
  for (const secret of [email, email.split('@')[0]!, PASSWORD]) {
    expect(kept).not.toContain(secret);
    expect(heard.join('\n')).not.toContain(secret);
  }

  await touch(game, 'account-sign-out');
  await isSeen(game, 'Sign out on this phone?');
  await answer(game, true);
  await isSeen(game, 'See you soon!');
  await game.picture('signed-out');
  await answer(game, true);
  expect(await session(game)).toMatchObject({ status: 'guest', family: null });

  const phone = await anotherPhone();
  await inRealTime(phone);
  await openAccount(phone, 'login');
  await phone.picture('login', { also: ['small', 'tablet'] });
  await signIn(phone, email, PASSWORD);
  await isSeen(phone, /Welcome back/);
  await phone.picture('welcome-back');
  await answer(phone, true);
  expect(await friends(phone)).toEqual(before);
});

test('signing in: what happens to the game of a guest, a wrong password, and a new one', async ({
  game,
  anotherPhone,
}) => {
  test.setTimeout(180_000);
  const other = await anotherPhone();
  const { email, password } = await signUp(other);

  await game.open();
  await makeFriends(game, ['fortling']);
  await inRealTime(game);
  await openAccount(game);
  await touch(game, 'account-have');
  await isSeen(game, 'What was found here without it goes away.');
  await game.picture('login-guest', { also: ['small'] });

  await touch(game, 'account-forgot');
  await isSeen(game, 'Write your address here first.');
  await signIn(game, email, 'not this one');
  await isSeen(game, 'The email address or the password is not right.');
  await expect(at(game, 'account-password')).toHaveValue('');
  await touch(game, 'account-forgot');
  await isSeen(game, 'If this address has an account, a letter is on its way.');
  await game.picture('login-forgot', { also: ['small'] });
  await answer(game, true);

  await game.do((g) => g.offline(true));
  await signIn(game, email, password);
  await isSeen(game, 'The postman is asleep.');
  await game.picture('login-offline', { also: ['small'] });
  await game.do((g) => g.offline(false));

  // on a slow network it takes a while until the phone knows who that was. They may have come from our letter: nobody writes to them again
  let network: 'slow' | 'gone' | 'back' = 'slow';
  const waiting: Route[] = [];
  const go = (route: Route): Promise<void> => (network === 'gone' ? route.abort() : route.continue());
  const becomes = async (next: 'gone' | 'back'): Promise<void> => {
    network = next;
    await Promise.all(waiting.splice(0).map(go));
  };
  await game.page.route('**/v1/me', (route) => (network === 'slow' ? void waiting.push(route) : go(route)));
  await write(game, 'account-password', password);
  await touch(game, 'account-login');
  await isSeen(game, 'One moment...');
  await expect(game.text('A letter for you')).toBeHidden();
  await game.picture('arriving', { also: ['small', 'tablet'] });
  await becomes('gone');
  await isSeen(game, /Welcome back/);
  await answer(game, true);
  await isSeen(game, 'The postman is asleep.');
  await game.picture('arriving-offline', { also: ['small', 'tablet'] });
  // nor does the overview speak of a letter, for whoever comes to it from another page meanwhile
  await game.do((g) => g.nav.push('account', { step: 'manage' }));
  await expect(at(game, 'account-export')).toBeVisible();
  await expect(at(game, 'account-to-letter')).toBeHidden();
  await game.do((g) => g.nav.back());
  network = 'slow';
  await game.tap('Try again');
  await isSeen(game, 'One moment...');
  await becomes('back');
  expect((await game.state()).player.creatures).toEqual({});
  expect(await session(game)).toMatchObject({ status: 'signedIn', role: 'adult' });
  await expect(at(game, 'account-export')).toBeVisible();
  await game.do((g) => g.nav.back());
  await game.at('globe');
});

test('a grown-up looks after the family: names, phones, what we know, and a child that goes', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(240_000);
  await mum.open();
  const { email, password } = await signUp(mum);
  const dad = await anotherPhone();
  await joinAsGrownUp(mum, dad);
  const added = await addKid(mum, { name: 'Brave Lantern' });
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, added);
  await mum.do((g) => g.parent(false));

  await openAccount(mum);
  await expect(at(mum, `account-child-${added.id}`)).toBeVisible();
  await expect(at(mum, `account-out-${added.id}`)).toBeVisible();
  await namesAreSaidOnce(mum);
  await mum.picture('manage', { also: ['small', 'tablet'] });

  // one more child begins at its first question, and a second phone of this one with its code
  await touch(mum, 'account-add-child');
  await expect(at(mum, 'pairing-age')).toBeVisible();
  // over the page that asks whose phone it is
  await mum.do((g) => g.nav.back());
  await expect(at(mum, 'pairing-add')).toBeVisible();
  await mum.do((g) => g.nav.back());
  await mum.at('account');
  await touch(mum, `account-child-${added.id}`);
  await touch(mum, 'account-child-code');
  await expect(at(mum, 'pairing-code')).toBeVisible();
  await mum.do((g) => g.nav.back());
  await mum.do((g) => g.nav.back());

  await touch(mum, 'account-name');
  await write(mum, 'account-name-field', '<b>');
  await touch(mum, 'account-name-keep');
  await isSeen(mum, 'Letters, digits and simple signs');
  await write(mum, 'account-name-field', '  Table of  Tea ');
  await mum.picture('manage-name', { also: ['small'] });
  await touch(mum, 'account-name-keep');
  await isSeen(mum, 'Table of Tea');
  expect((await session(mum)).family?.name).toBe('Table of Tea');

  // everything that we know, as a file, and only for as long as the page is open
  await touch(mum, 'account-export');
  await expect.poll(() => mum.do((g) => g.diary().shared.length)).toBe(1);
  const file = await mum.do(async (g) => (await fetch(g.diary().shared[0]!)).text());
  expect(file).toContain(email);
  expect(JSON.parse(file)).toBeTruthy();

  // the phone of the child leaves the table, and its game stays on it
  await at(mum, 'account').evaluate((page) => page.scrollIntoView());
  await touch(mum, `account-out-${added.id}`);
  await isSeen(mum, 'Sign out this phone?');
  await answer(mum, true);
  await expect(at(mum, `account-out-${added.id}`)).toBeHidden();
  await kid.do((g) =>
    g.stores.session
      .getState()
      .refresh()
      .catch(() => undefined),
  );
  await openAccount(kid);
  await isSeen(kid, 'This phone is not connected any more.');
  await kid.picture('again-child', { also: ['small'] });

  await touch(mum, `account-child-${added.id}`);
  await isSeen(mum, 'No phone at the table');
  await namesAreSaidOnce(mum);
  await mum.picture('child', { also: ['small'] });
  await touch(mum, 'account-child-delete');
  await isSeen(mum, 'There are no 14 days');
  await mum.picture('child-delete', { also: ['small', 'tablet'] });
  await write(mum, 'account-password', 'not this one');
  await touch(mum, 'account-delete-now');
  await isSeen(mum, 'That is not the password of this account.');
  await expect(at(mum, 'account-password')).toHaveValue('');
  await write(mum, 'account-password', password);
  await touch(mum, 'account-delete-now');
  await expect(at(mum, 'account-export')).toBeVisible();
  await expect(at(mum, `account-child-${added.id}`)).toBeHidden();
  expect((await session(mum)).family?.members).toHaveLength(2);

  // with dad at the table only the own part goes, under one condition
  await touch(mum, 'account-delete');
  await isSeen(mum, 'The others keep everything, as long as one of them has confirmed the email address.');
  await mum.picture('delete-me', { also: ['small'] });

  await mum.do((g) => g.nav.back());
  await expect(at(mum, 'account-export')).toBeVisible();
  await mum.do((g) => g.nav.back());
  await mum.at('globe');
  const gone = await mum.do((g) =>
    fetch(g.diary().shared[0]!).then(
      () => false,
      () => true,
    ),
  );
  expect(gone).toBe(true);
});

test('the last grown-up takes the family along in 14 days, and can change that', async ({ game }) => {
  await game.open();
  const { password } = await signUp(game);
  await openAccount(game);
  await touch(game, 'account-delete');
  await isSeen(game, 'Your whole family');
  await game.picture('delete-family', { also: ['small', 'tablet'] });
  // without the password nothing happens, except that the page shows where it belongs
  await game.page.setViewportSize(SIZES.small);
  // for half a second after a fold a page goes back to its place, whatever moves it
  await game.settled();
  await touch(game, 'account-delete-now');
  await expect(at(game, 'account-password')).toBeFocused();
  await expect(at(game, 'account-password')).toBeInViewport({ ratio: 1 });
  await game.page.setViewportSize(SIZES.phone);
  await write(game, 'account-password', password);
  await touch(game, 'account-delete-now');
  await expect(at(game, 'account-ending')).toBeVisible();
  const day = await game.do((g) => {
    const { deleteAfter } = g.stores.session.getState();
    return new Date(deleteAfter! + g.services.clock.tz() * 60_000).toISOString().slice(0, 10);
  });
  const inTwoWeeks = Date.parse(day) - Date.now();
  expect(inTwoWeeks).toBeGreaterThan(12 * 86_400_000);
  expect(inTwoWeeks).toBeLessThan(15 * 86_400_000);
  await isSeen(game, new RegExp(`This account ends on .*${Number(day.slice(8))}`));
  await game.picture('ending', { also: ['small'] });
  await touch(game, 'account-keep');
  await expect(at(game, 'account-ending')).toBeHidden();
  await isSeen(game, 'Your account stays.');
});

test('whoever has forgotten the password still deletes a child: a letter, a new password, and back on that page', async ({
  game,
}) => {
  test.setTimeout(180_000);
  await game.open();
  const { email } = await signUp(game);
  const kid = await addKid(game, { name: 'Brave Lantern' });
  await game.do((g) => g.parent(false));
  await openAccount(game);
  await touch(game, `account-child-${kid.id}`);
  await touch(game, 'account-child-delete');
  await write(game, 'account-password', 'one of the old ones');
  await touch(game, 'account-delete-now');
  await isSeen(game, 'That is not the password of this account.');
  await expect(at(game, 'account-forgot')).toBeInViewport({ ratio: 1 });
  await game.picture('forgotten-refused', { also: ['small', 'tablet'] });

  // a phone opens its keyboard there. The way to a new password stays in sight, and so does the reason to take it
  await game.page.setViewportSize(SIZES.small);
  await game.settled();
  await game.do((g, points) => g.keyboard(points), KEYBOARD);
  await expect.poll(() => edges(at(game, 'account-delete-now'))).toMatchObject({ within: true });
  const [field, reason, another] = await Promise.all(
    [
      at(game, 'account-password'),
      game.text('That is not the password of this account.'),
      at(game, 'account-forgot'),
    ].map(edges),
  );
  expect([field, reason, another]).toEqual(Array(3).fill(expect.objectContaining({ within: true })));
  expect(reason!.lower).toBeLessThanOrEqual(another!.upper);
  await game.picture('forgotten-keyboard');
  await game.do((g) => g.keyboard(0));
  await game.page.setViewportSize(SIZES.phone);
  await game.settled();

  // what a new password does is said before the letter goes out, and no is an answer
  await touch(game, 'account-forgot');
  await isSeen(game, `We send a letter to ${email}. A new password signs you out on all your phones, this one too.`);
  await game.picture('forgotten-ask', { also: ['small', 'tablet'], languages: ['en'] });
  await answer(game, false);
  await expect(game.page.getByTestId('dialog-no')).toBeHidden();
  expect(resetLink(game, email)).toBeUndefined();

  await game.do((g) => g.offline(true));
  await touch(game, 'account-forgot');
  await answer(game, true);
  await isSeen(game, 'The postman is asleep.');
  await game.picture('forgotten-offline', { also: ['small'], languages: ['en'] });
  await answer(game, true);
  await game.do((g) => g.offline(false));

  await write(game, 'account-password', 'another old one');
  await askForLetter(game);
  await expect(at(game, 'account-password')).toHaveValue('');
  await game.picture('forgotten-sent', { also: ['small', 'tablet'], languages: ['en'] });
  await answer(game, true);

  // it takes longer than the rooms of the grown-ups stay open, and the new password has signed out this phone
  await choosePassword(game, email, PASSWORD);
  await lookAway(game, 2 * 60_000);
  await isSeen(game, 'Sign in with the new password?');
  await game.at('globe');
  await game.picture('forgotten-back', { also: ['small', 'tablet'], languages: ['en'] });
  await answer(game, true);
  await game.at('account');
  await isSeen(game, 'Now the new password, and you are back where you were.');
  await expect(at(game, 'account-email')).toHaveValue(email);
  await game.picture('forgotten-login', { also: ['small', 'tablet'] });
  await write(game, 'account-password', PASSWORD);
  await touch(game, 'account-login');

  // the page itself says that they are back: nothing lies in front of it
  await isSeen(game, 'Delete Brave Lantern');
  await isSeen(game, 'There are no 14 days');
  await expect(game.page.getByTestId('dialog-yes')).toBeHidden();
  expect((await session(game)).family?.members).toHaveLength(2);
  await write(game, 'account-password', PASSWORD);
  await touch(game, 'account-delete-now');
  await expect(at(game, 'account-export')).toBeVisible();
  await expect(at(game, `account-child-${kid.id}`)).toBeHidden();
  expect((await session(game)).family?.members).toHaveLength(1);
});

test('the account goes without the old password as well, also with an address that nobody has confirmed', async ({
  game,
}) => {
  test.setTimeout(150_000);
  const spanish = { also: ['small' as const, 'tablet' as const], languages: ['es' as const] };
  await game.open();
  const { email } = await signUp(game, { confirmed: false });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await openAccount(game);
  await touch(game, 'account-more');
  await touch(game, 'account-delete');
  await game.picture('forgotten-delete', { also: ['small', 'tablet'] });
  await touch(game, 'account-forgot');
  await isSeen(game, `Enviamos una carta a ${email}.`);
  await game.picture('forgotten-ask', spanish);
  await answer(game, true);
  await isSeen(game, /^Una carta va en camino\./);
  await game.picture('forgotten-sent', spanish);
  await answer(game, true);
  await choosePassword(game, email, PASSWORD);

  // back within a moment: the rooms are still open, and nobody has to read first why this phone is signed out
  await lookAway(game);
  await expect(at(game, 'account-email')).toHaveValue(email);
  await expect(at(game, 'account-again')).toBeHidden();
  await write(game, 'account-password', PASSWORD);
  await touch(game, 'account-login');
  await isSeen(game, 'Toda tu familia');
  await write(game, 'account-password', PASSWORD);
  await touch(game, 'account-delete-now');
  await expect(at(game, 'account-ending')).toBeVisible();

  // whoever keeps the account after all is not led to the way out again
  await touch(game, 'account-keep');
  await isSeen(game, 'Tu cuenta se queda.');
  await expect(at(game, 'account-ending')).toBeHidden();
  await expect(at(game, 'account-export')).toBeVisible();
});

test('whoever has left the page meanwhile comes back to the overview, and letters have an end', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open();
  const { email } = await signUp(game);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await openAccount(game);
  await touch(game, 'account-delete');
  await askForLetter(game);
  await answer(game, true);
  await game.do((g) => g.nav.back());
  await expect(at(game, 'account-export')).toBeVisible();
  await choosePassword(game, email, PASSWORD);
  await lookAway(game, 2 * 60_000);
  await isSeen(game, '¿Entrar con la contraseña nueva?');
  await game.picture('forgotten-back', { also: ['small', 'tablet'], languages: ['es'] });
  await answer(game, true);
  await isSeen(game, 'Ahora la contraseña nueva, y vuelves adonde estabas.');
  await expect(at(game, 'account-email')).toHaveValue(email);
  await write(game, 'account-password', PASSWORD);
  await touch(game, 'account-login');
  await expect(at(game, 'account-export')).toBeVisible();
  await expect(at(game, 'account-delete-now')).toBeHidden();

  // four letters an hour are enough. This server never counts that far
  await game.page.route('**/v1/auth/forgot', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, status: 429, json: { error: 'slowDown', message: 'too many', retryAfter: 2_400 } });
  });
  await touch(game, 'account-delete');
  await touch(game, 'account-forgot');
  await answer(game, true);
  await isSeen(game, /^Eso fue mucho a la vez\. Espera 40.min/);
  await game.picture('forgotten-enough', { also: ['small'], languages: ['es'] });
});

/** What the legal text calls the buttons on the way out: **Family**, **Account → Delete**, **Keep my account**. */
const namesInTheLegalText = (language: 'en' | 'es'): string[] => {
  const text = readFileSync(join(root, `docs/legal/${language}/delete-your-account.md`), 'utf8');
  const [, inTheApp = ''] = text.split('\n## ');
  return [...inTheApp.matchAll(/\*\*([^*]+)\*\*/g)].slice(0, 3).flatMap(([, name]) => name!.split(' → '));
};
for (const language of ['en', 'es'] as const)
  test(`the way out has the names that the legal text promises, ${language}`, async ({ game, anotherPhone }) => {
    const [family, account, remove, keep] = namesInTheLegalText(language) as [string, string, string, string];
    await game.open();
    const { email, password } = await signUp(game);
    const kid = await addKid(game, { name: 'Brave Lantern' });
    await game.do((g, locale) => {
      g.parent(false);
      g.stores.device.getState().change({ locale });
    }, language);
    /** A button is found by the name that a person reads first on it. */
    const press = (phone: Game, name: string): Promise<void> =>
      phone.page
        .getByRole('button', { name: new RegExp(`^${name}(\\.|$)`) })
        .filter({ visible: true })
        .click();

    await game.page.getByRole('tab', { name: family }).click();
    await game.at('family');
    await game.do((g) => g.grownUp('yes'));
    await touch(game, 'teacup');
    await game.at('parents');
    await press(game, account);
    await game.at('account');
    // only one child: the account, the child, and the same word
    await touch(game, `account-child-${kid.id}`);
    await press(game, remove);
    await expect(at(game, 'account-delete-now')).toBeVisible();
    await game.do((g) => g.nav.back());
    await game.do((g) => g.nav.back());
    // the whole family
    await press(game, remove);
    await write(game, 'account-password', password);
    await touch(game, 'account-delete-now');
    await expect(at(game, 'account-ending')).toBeVisible();
    const until = (): Promise<number | null> => game.do((g) => g.stores.session.getState().deleteAfter);
    const days = Math.round(((await until())! - Date.now()) / 86_400_000);
    expect(days).toBe(14);
    await expect.poll(() => game.mail(email)).toContain(keep);
    // changed the mind on another day: come back, and take it back
    await touch(game, 'account-sign-out');
    await answer(game, true);
    await answer(game, true);
    const later = await anotherPhone();
    await inRealTime(later);
    await later.do((g, locale) => g.stores.device.getState().change({ locale }), language);
    await openAccount(later, 'login');
    await signIn(later, email, password);
    await answer(later, true);
    await press(later, keep);
    await expect
      .poll(() => later.do((g) => g.stores.session.getState().deleteAfter), { message: 'the account stays' })
      .toBeNull();
  });

test('a file that comes after somebody has left the page is not written at all', async ({ game }) => {
  await game.open();
  await signUp(game);
  await openAccount(game);
  let arrive = (): void => undefined;
  const slow = new Promise<void>((done) => {
    arrive = done;
  });
  await game.page.route('**/v1/account/export', async (route) => {
    await slow;
    await route.continue();
  });
  const written = await game.page.evaluateHandle(() => {
    const files: string[] = [];
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (file: Blob) => {
      files.push(file.type);
      return make(file);
    };
    return files;
  });
  const asked = game.page.waitForRequest('**/v1/account/export');
  await touch(game, 'account-export');
  await asked;
  await touch(game, 'account-delete');
  await isSeen(game, 'What goes away');
  const answered = game.page.waitForResponse('**/v1/account/export');
  arrive();
  await (await answered).finished();
  await game.page.waitForTimeout(500);
  expect(await written.jsonValue()).toEqual([]);
  expect(await game.do((g) => g.diary().shared.length)).toBe(0);
});

test('signing out without a network says what would be lost', async ({ game }) => {
  await game.open();
  const { email, password } = await signUp(game);
  await openAccount(game, 'manage');
  await game.do((g) => {
    g.offline(true);
    g.run({ type: 'flag', key: 'ui:last', value: 1 });
  });
  await touch(game, 'account-sign-out');
  await isSeen(game, 'The last things from this phone have not reached the account yet.');
  await game.picture('sign-out-offline');
  await answer(game, false);
  expect((await session(game)).status).toBe('signedIn');
  expect((await game.state()).player.flags['ui:last']).toBe(1);

  // the server does not know this phone any more: everything is still here, and the same address brings it back
  await game.do(async (g) => {
    g.offline(false);
    await g.services.net.call('POST /v1/auth/logout');
    await g.stores.session
      .getState()
      .refresh()
      .catch(() => undefined);
  });
  await isSeen(game, 'This phone is not connected any more. Everything on it is still there.');
  await game.picture('again', { also: ['small'] });
  await touch(game, 'account-again');
  await isSeen(game, 'Use the same address as before');
  await game.picture('login-again', { languages: ['en'] });
  await signIn(game, email, password);
  await isSeen(game, /Welcome back/);
  await answer(game, true);
  expect((await game.state()).player.flags['ui:last']).toBe(1);
});

test('the phone of a child, and a family that is paused', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await openAccount(kid);
  await isSeen(kid, 'The account belongs to your grown-ups.');
  await namesAreSaidOnce(kid);
  await kid.picture('kid', { also: ['small', 'tablet'] });
  await touch(kid, 'account-sign-out');
  await isSeen(kid, 'Take this phone from the table?');
  await answer(kid, false);
  expect((await session(kid)).status).toBe('signedIn');

  await openAccount(mum);
  await mum.do((g) => g.stores.session.setState({ problem: 'importRefused' }));
  await isSeen(mum, 'Two games met');
  await mum.picture('refused');
  await answer(mum, true);
  await mum.do((g) => g.stores.session.setState({ problem: 'suspended' }));
  await isSeen(mum, 'Our support team has paused this profile.');
  await expect(at(mum, 'account-export')).toBeEnabled();
  await expect(at(mum, 'account-delete')).toBeEnabled();
  await mum.picture('paused');
});

test('a guest deletes the game on this phone', async ({ game }) => {
  await game.open();
  await openAccount(game);
  await touch(game, 'account-forget');
  await isSeen(game, 'Delete the game on this phone?');
  await game.picture('forget');
  await answer(game, false);
  expect((await game.state()).phase).toBe('playing');
  await touch(game, 'account-forget');
  await answer(game, true);
  await game.at('welcome');
  expect((await game.state()).phase).toBe('new');
});

test('a second grown-up takes a chair with a code', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await signUp(mum);
  const code = await invite(mum);
  const dad = await anotherPhone();
  await inRealTime(dad);
  await dad.do((g, word) => {
    g.grownUp('yes');
    g.nav.push('account', { step: 'register', code: word });
  }, code);
  await isSeen(dad, 'You take a chair in the family that gave you this code.');
  await dad.picture('chair', { also: ['small'] });
  await fillIn(dad, { email: newAddress() });
  await isSeen(dad, 'A letter for you');
  expect((await session(dad)).family?.members).toHaveLength(2);
});

test('drumming fingers make one account, and "back" in the middle of a movement does no harm', async ({ game }) => {
  await game.open({ size: 'small' });
  await inRealTime(game);
  await openAccount(game);
  let made = 0;
  game.page.on('request', (request) => {
    if (request.url().endsWith('/v1/auth/register')) made++;
  });
  await at(game, 'account-make').dblclick();
  await at(game, 'account-next').dblclick();
  // back and on again while the pages are still coming in
  for (let i = 0; i < 3; i++) {
    await game.do((g) => g.nav.back());
    await touch(game, 'account-next');
  }
  await write(game, 'account-year', '1985');
  await at(game, 'account-next').dblclick();
  await write(game, 'account-email', newAddress());
  await write(game, 'account-password', PASSWORD);
  await at(game, 'account-next').dblclick();
  await game.page.getByRole('checkbox').click();
  await at(game, 'account-create').dblclick();
  await game.do((g) => g.nav.back());
  await isSeen(game, 'A letter for you');
  expect(made).toBe(1);

  await at(game, 'account-letter-again').dblclick();
  await isSeen(game, 'A new letter is on its way.');
  // between the letter and the account as often as somebody likes: the way out stays one touch long
  for (let i = 0; i < 2; i++) {
    await touch(game, 'account-more');
    await touch(game, 'account-to-letter');
  }
  await at(game, 'account-more').dblclick();
  // two questions about the same thing would lie on top of each other
  await at(game, 'account-sign-out').dblclick();
  await isSeen(game, 'Sign out on this phone?');
  await answer(game, false);
  await expect(game.text('Sign out on this phone?')).toBeHidden();
  await game.do((g) => g.nav.back());
  await isSeen(game, 'A letter for you');
  await game.do((g) => g.nav.back());
  await game.at('globe');
});

test('a Spanish family without a network reads what is the matter, and nothing is lost', async ({ game }) => {
  await game.open({ size: 'small' });
  const { password } = await signUp(game);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.do((g) => g.offline(true));
  await openAccount(game);
  await expect(game.page.getByRole('button', { name: 'Probar otra vez' })).toBeVisible();
  await game.picture('offline-manage', { also: ['phone', 'tablet'], languages: ['es'] });
  await touch(game, 'account-export');
  await game.picture('offline-export', { languages: ['es'] });
  await touch(game, 'account-name');
  await write(game, 'account-name-field', 'Casa Ñandú');
  await touch(game, 'account-name-keep');
  await expect(at(game, 'account-name-field')).toHaveValue('Casa Ñandú');
  await game.picture('offline-name', { languages: ['es'] });
  await touch(game, 'account-delete');
  await write(game, 'account-password', password);
  await touch(game, 'account-delete-now');
  await expect(at(game, 'account-password')).toBeFocused();
  await expect(at(game, 'account-password')).toHaveValue('');
  await game.picture('offline-delete', { languages: ['es'] });
  expect(await game.do((g) => g.stores.session.getState().deleteAfter)).toBeNull();
});

test('whoever only listens hears where they are, what it is about, and then what they can do', async ({ game }) => {
  await game.open();
  await openAccount(game, 'register');
  await touch(game, 'account-next');
  await expect(at(game, 'account')).toMatchAriaSnapshot(`
    - button "Back"
    - heading "A new account"
    - img "Page 2 of 4"
    - heading "When were you born?"
    - text: We look at it once and do not store it. Year of birth
    - textbox "Year of birth"
    - button "Next"
  `);
  await signUp(game);
  await expect(at(game, 'account-delete')).toBeVisible();
  // the name of a person is said once, although it also belongs to the picture beside it
  await expect(at(game, 'account')).toMatchAriaSnapshot(`
    - button "Back"
    - heading "Account"
    - heading "Family"
    - button /Name of the family/
    - text: /Your address .+@family.test/
    - heading "Phones"
    - text: /^\\w+ \\w+ Phone, last used on \\w+ \\d+ This phone$/
    - heading "What we have"
    - button /^Export. Everything/
    - button "Privacy notice"
    - button "Terms of use"
    - heading "Leave"
    - button /^Sign out on this phone/
    - button /^Delete. Your account/
  `);
  await touch(game, 'account-delete');
  await expect(at(game, 'account')).toMatchAriaSnapshot(`
    - button "Back"
    - heading "Delete the account"
    - heading "What goes away"
    - heading "When"
    - heading "What stays"
    - textbox "Your password"
    - button "Show the password"
    - button "New password"
    - button "Delete"
  `);
  await game.do((g) => g.nav.back());

  const kid = await addKid(game, { name: 'Brave Lantern' });
  await expect(at(game, `account-child-${kid.id}`)).toMatchAriaSnapshot('- button /^Brave Lantern/');
  await touch(game, `account-child-${kid.id}`);
  await expect(at(game, 'account')).toMatchAriaSnapshot(`
    - button "Back"
    - heading "Account"
    - heading "Brave Lantern"
  `);
  await namesAreSaidOnce(game);
  await touch(game, 'account-child-figure');
  await isSeen(game, 'Brave Lantern');
  await namesAreSaidOnce(game);
});

test('large letters, big buttons and calm pictures fit on the smallest phone as well', async ({ game }) => {
  const grandmother = { languages: ['es' as const], also: ['small' as const] };
  const look = async (name: string): Promise<void> => {
    await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
    await largeLetters(game);
    await game.picture(name, grandmother);
  };
  await game.open();
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true }));
  await inRealTime(game);
  await openAccount(game);
  await look('large-choose');
  await touch(game, 'account-make');
  await look('large-register');
  await touch(game, 'account-next');
  await write(game, 'account-year', '1950');
  await touch(game, 'account-next');
  await write(game, 'account-email', newAddress());
  await write(game, 'account-password', PASSWORD);
  await look('large-address');
  await touch(game, 'account-next');
  await look('large-terms');
  await game.page.getByRole('checkbox').click();
  await touch(game, 'account-create');
  await expect(at(game, 'account-opened')).toBeVisible();
  await look('large-letter');
  await touch(game, 'account-more');
  await look('large-manage');
  await touch(game, 'account-delete');
  await look('large-delete');
});
