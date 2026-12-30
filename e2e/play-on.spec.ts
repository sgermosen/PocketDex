/**
 * What the family was promised in section 7 of the privacy notice: a grown-up corrects the profile of a child, and a phone whose account is
 * gone plays on with everybody who is on it.
 */
import { DAY, DEFAULT_AVATAR } from '@game/core';
import type { Locator } from '@playwright/test';
import { addKid, befriendOnServer, pair, signUp } from './support/family.ts';
import type { Game, Size } from './support/game.ts';
import { expect, test } from './support/game.ts';

const ALL: Size[] = ['small', 'tablet'];
const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();
const friendsOf = async (game: Game): Promise<string[]> =>
  Object.values((await game.state()).player.creatures)
    .map((one) => one.speciesId)
    .sort();

async function answer(game: Game, yes: boolean): Promise<void> {
  // a quick second tap must not answer, so the buttons of a question sleep for a blink
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await touch(game, yes ? 'dialog-yes' : 'dialog-no');
}
async function openAccount(game: Game, step?: 'login'): Promise<void> {
  await game.do((g, wish) => {
    g.grownUp('yes');
    g.nav.push('account', wish ? { step: wish } : undefined);
  }, step);
  await game.at('account');
}
async function openRules(game: Game, playerId?: string): Promise<void> {
  await game.do((g, id) => {
    g.grownUp('yes');
    g.nav.push('safety', id ? { playerId: id } : undefined);
  }, playerId);
  await game.at('safety');
  await expect(at(game, 'rule-day')).toBeVisible();
}
async function toTheTable(game: Game): Promise<void> {
  await game.do((g) => g.nav.reset('family'));
  await game.at('family');
}
/** The phone asks the server, and hears that nobody knows it any more. */
async function hears(game: Game): Promise<void> {
  await game.do((g) =>
    g.stores.session
      .getState()
      .refresh()
      .catch(() => undefined),
  );
  expect((await game.state()).session.problem).toBe('expired');
}
/** As when a grown-up signs this phone out from their own one. */
async function loseTheTable(game: Game): Promise<void> {
  await game.do((g) => g.services.net.call('POST /v1/auth/logout'));
  await hears(game);
}
/** The same hour, so many days later. */
const daysLater = (game: Game, days: number): Promise<void> =>
  game.do((g, ms) => g.setTime(new Date(g.now() + ms + g.services.clock.tz() * 60_000).toISOString()), days * DAY);
/** Those who live there on this day, not somebody who follows the walkers. */
const livesThere = async (game: Game): Promise<number> =>
  (await game.state()).world.near.filter(({ from }) => from.kind === 'wild').length;
async function setOut(game: Game): Promise<void> {
  await game.do(async (g) => {
    g.nav.reset('globe');
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
  await game.do((g) => g.walk(40, 45));
}

test('a grown-up deletes a child, and its phone plays on with everybody until it sits down again', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  const { password } = await signUp(mum);
  const child = await addKid(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, child);
  await befriendOnServer(kid);
  const friends = await friendsOf(kid);
  expect(friends.length).toBeGreaterThan(0);

  await mum.do(
    (g, [id, password]) => g.services.net.call('DELETE /v1/family/players/:id', { params: { id }, body: { password } }),
    [child.id, password] as const,
  );
  await hears(kid);
  await toTheTable(kid);
  await isSeen(kid, 'This phone is not at the table any more.');
  await kid.picture('table', { also: ALL });

  // a child alone changes nothing, and neither does a look at the question
  await kid.do((g) => g.grownUp('no'));
  await touch(kid, 'play-on');
  await isSeen(kid, 'the game of the account counts');
  await kid.picture('question', { also: ALL });
  await answer(kid, true);
  await expect(at(kid, 'dialog-yes')).toHaveCount(0);
  await touch(kid, 'play-on');
  await answer(kid, false);
  expect((await kid.state()).session).toMatchObject({ status: 'signedIn', problem: 'expired' });

  await kid.do((g) => g.grownUp('yes'));
  await touch(kid, 'play-on');
  await answer(kid, true);
  await isSeen(kid, 'Here you go on, with everybody who is here.');
  await kid.at('globe');
  await kid.picture('goes-on', { also: ['small'], languages: ['en'] });
  const state = await kid.state();
  expect(state).toMatchObject({ sync: 'guest', session: { status: 'guest', role: null, problem: null, family: null } });
  // one yes was for this one thing: the rooms of the grown-ups are closed again
  expect(state.device.parentOpen).toBe(false);
  expect(await friendsOf(kid)).toEqual(friends);

  // eleven days later, longer than any account could have planned for this phone, in a forest without a network: somebody is out there
  await kid.do((g) => g.offline(true));
  await daysLater(kid, 11);
  await setOut(kid);
  await expect.poll(() => livesThere(kid)).toBeGreaterThan(0);
  await expect(at(kid, 'trouble-thread')).toHaveCount(0);
  await kid.picture('eleventh-day', { languages: ['en'] });
  await kid.reopen();
  await expect.poll(() => livesThere(kid)).toBeGreaterThan(0);
  expect(await friendsOf(kid)).toEqual(friends);

  // a new chair, a new code, and everybody comes along
  await kid.do((g) => g.offline(false));
  const again = await addKid(mum);
  await pair(kid, again);
  await expect
    .poll(async () => (await kid.state()).session)
    .toMatchObject({ status: 'signedIn', playerId: again.id, problem: null });
  expect((await kid.state()).player.guest).toBe(false);
  expect(await friendsOf(kid)).toEqual(friends);
});

test('a child gets a new chair in place of the deleted one, and everybody comes along without another question', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  const { password } = await signUp(mum);
  const child = await addKid(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, child);
  await befriendOnServer(kid);
  const friends = await friendsOf(kid);
  await mum.do(
    (g, [id, password]) => g.services.net.call('DELETE /v1/family/players/:id', { params: { id }, body: { password } }),
    [child.id, password] as const,
  );
  await hears(kid);
  // the large button on the table, not the quiet one below it
  await toTheTable(kid);
  await kid.do((g) => g.grownUp('yes'));
  await touch(kid, 'back-to-the-table');
  await kid.at('joinFamily');
  const again = await addKid(mum);
  await pair(kid, again);
  await expect
    .poll(async () => (await kid.state()).session)
    .toMatchObject({ status: 'signedIn', playerId: again.id, problem: null });
  expect(await friendsOf(kid)).toEqual(friends);
  await kid.reopen();
  expect(await friendsOf(kid)).toEqual(friends);
});

test('the globe speaks about the thread only on the first day without anybody who lives there', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await loseTheTable(kid);
  await kid.do((g) => g.offline(true));
  await kid.do((g) => g.nav.reset('globe'));
  await setOut(kid);
  await expect.poll(() => livesThere(kid)).toBeGreaterThan(0);
  await expect(at(kid, 'trouble-thread')).toHaveCount(0);
  await kid.do((g) => g.run({ type: 'outing.end' }));

  // the days that the server gave to this phone are used up
  await daysLater(kid, 20);
  await kid.do((g) => g.nav.reset('globe'));
  await isSeen(kid, 'The thread to your family has come off.');
  await kid.picture('thread-asleep', { also: ALL });
  await setOut(kid);
  // whatever is within reach matters more, and chance may have put a well or a walker there: they have been met already here
  await kid.do((g) => {
    const wells = g.state().world.wells.flatMap(({ at }) => (at.kind === 'map' ? [`w:${at.slot}`] : []));
    const claims = Object.fromEntries(wells.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({
      player: { ...player, personal: [], claims: { ...player.claims, ...claims } },
    }));
  });
  await expect(at(kid, 'trouble-thread')).toBeVisible();
  expect(await livesThere(kid)).toBe(0);
  await kid.picture('thread', { also: ALL });
  await touch(kid, 'trouble-thread');
  await kid.at('family');
  await expect(at(kid, 'play-on')).toBeVisible();
});

test('the page of the account has the same way on, for a child and for a grown-up', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  const { email } = await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await loseTheTable(kid);
  await openAccount(kid);
  await isSeen(kid, 'This phone is not connected any more.');
  await kid.picture('account-child', { also: ALL });
  await touch(kid, 'account-play-on');
  await answer(kid, true);
  await isSeen(kid, 'Here you go on, with everybody who is here.');
  expect((await kid.state()).session.status).toBe('guest');

  await loseTheTable(mum);
  await openAccount(mum);
  await mum.picture('account-grown-up', { also: ALL });
  await touch(mum, 'account-again');
  await expect(mum.text(/If nobody has opened the link in our letter/)).toBeHidden();
  await at(mum, 'account-email').fill(email);
  await at(mum, 'account-password').fill('not this one at all');
  await touch(mum, 'account-login');
  // in sight without any search, and the shorter way as well
  await expect(mum.text(/If nobody has opened the link in our letter/)).toBeInViewport({ ratio: 1 });
  await expect(at(mum, 'account-forgot')).toBeInViewport({ ratio: 1 });
  await mum.picture('login-forgotten', { also: ['small', 'tablet'] });
  await mum.do((g) => g.nav.back());
  await touch(mum, 'account-play-on');
  await answer(mum, true);
  await mum.at('globe');
  expect(await mum.state()).toMatchObject({ sync: 'guest', session: { status: 'guest' } });
});

test('a grown-up corrects name, figure and age, and the phone of the child follows', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  await signUp(mum);
  const child = await addKid(mum, { name: 'Brave Lantern', ageBand: 'tween' });
  const kid = await anotherPhone({ age: 'tween' });
  await pair(kid, child);
  const profile = async (): Promise<Awaited<ReturnType<Game['state']>>['player']['profile']> => {
    await kid.do((g) => g.stores.game.getState().syncNow());
    return (await kid.state()).player.profile;
  };

  await openAccount(mum);
  await touch(mum, `account-child-${child.id}`);
  await mum.picture('child', { also: ALL });
  await touch(mum, 'account-child-figure');
  await expect(at(mum, 'account-look-name')).toHaveText('Brave Lantern');
  await touch(mum, 'account-look-dice');
  await expect(at(mum, 'account-look-name')).not.toHaveText('Brave Lantern');
  const name = (await at(mum, 'account-look-name').textContent())!;
  await touch(mum, 'look-hair');
  await touch(mum, 'look-hair-braids');
  await mum.picture('figure', { also: ALL });

  // without a connection it stays on the page, with the reason beside the button
  await mum.do((g) => g.offline(true));
  await touch(mum, 'account-look-keep');
  await isSeen(mum, 'The postman is asleep.');
  await mum.picture('figure-refused', { also: ['small'], languages: ['en'] });
  await mum.do((g) => g.offline(false));
  await touch(mum, 'account-look-keep');
  await expect(at(mum, 'account-child-figure')).toBeVisible();
  await mum.picture('figure-kept', { languages: ['en'] });
  await isSeen(mum, name);
  await expect.poll(profile).toMatchObject({ nickname: name, avatar: { ...DEFAULT_AVATAR, hair: 'braids' } });

  // while she looks for other hair, the other grown-up changes the name: it stays
  await touch(mum, 'account-child-figure');
  await touch(mum, 'look-hair');
  await touch(mum, 'look-hair-bun');
  await mum.do(async (g, id) => {
    await g.services.net.call('PATCH /v1/family/players/:id', { params: { id }, body: { nickname: 'Swift Otter' } });
    await g.stores.session.getState().refresh();
  }, child.id);
  await expect(at(mum, 'account-look-name')).toHaveText('Swift Otter');
  await touch(mum, 'account-look-keep');
  await expect(at(mum, 'account-child-figure')).toBeVisible();
  await expect.poll(profile).toMatchObject({ nickname: 'Swift Otter', avatar: { hair: 'bun' } });
  await mum.do((g) => g.nav.back());
  await mum.do((g) => g.nav.back());

  await expect(mum.page.getByTestId('toast')).toHaveCount(0);

  await openRules(mum, child.id);
  await expect(at(mum, 'rule-age')).toBeVisible();
  await mum.picture('age', { also: ALL });
  await touch(mum, 'rule-age-little');
  await isSeen(mum, 'What you have set yourself stays when it is stricter.');
  await mum.picture('age-question', { also: ['small'] });
  await answer(mum, false);
  expect(await profile()).toMatchObject({ ageBand: 'tween' });
  await touch(mum, 'rule-age-little');
  await answer(mum, true);
  await expect.poll(profile).toMatchObject({ ageBand: 'little' });
  // the page has the rules of the new age, and they have reached the child
  await isSeen(mum, /ends after 400.m/);
  expect((await kid.state()).player.safety).toMatchObject({ radiusM: 400, requireHandshake: true });
  await expect(at(mum, 'rule-age-little')).toHaveAttribute('aria-selected', 'true');

  // the way back is longer, and she reads that before she takes it
  await touch(mum, 'rule-age-kid');
  await isSeen(mum, 'nothing gets looser by itself');
  await mum.picture('age-older', { also: ['small'] });
  await answer(mum, false);

  // the child reads it, and has nothing to touch
  await kid.do((g) => {
    g.grownUp('no');
    g.nav.push('safety');
  });
  await kid.at('safety');
  await expect(at(kid, 'rule-age')).toContainText('4 to 6 years');
  await expect(at(kid, 'rule-age-kid')).toHaveCount(0);
  await kid.picture('age-child', { also: ['small'] });
});

test('a guest finds only the ages of children', async ({ game }) => {
  await game.open({ age: 'adult' });
  await openRules(game);
  await isSeen(game, 'A grown-up plays on this phone. Is it a child?');
  await game.picture('age-guest', { also: ALL });
  await touch(game, 'rule-age-kid');
  await isSeen(game, 'From then on a child plays on this phone');
  await game.picture('age-guest-question', { also: ['small'] });
  await answer(game, true);
  await expect.poll(async () => (await game.state()).player.profile.ageBand).toBe('kid');
  await isSeen(game, 'The usual rules and the walking goals follow from it.');
  await expect(game.page.getByText('18 or older')).toHaveCount(0);
  await expect(at(game, 'rule-age').getByRole('button')).toHaveCount(3);
});

test('large letters on the smallest phone', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small', letters: 1.5 });
  await openRules(game);
  await game.picture('large-letters-age');
  await touch(game, 'rule-age-little');
  await isSeen(game, '4 to 6 years?');
  await game.picture('large-letters-question');
  await answer(game, false);
  await game.do((g) => g.nav.back());

  await game.do((g) => {
    g.offline(true);
    g.stores.session.setState({ status: 'signedIn', role: 'kid', playerId: 'p', problem: 'expired' });
  });
  await toTheTable(game);
  await at(game, 'play-on').scrollIntoViewIfNeeded();
  await game.picture('large-letters-table');
  await openAccount(game);
  await game.picture('large-letters-account');
  await touch(game, 'account-play-on');
  await isSeen(game, 'Play on without the account?');
  await game.picture('large-letters-play-on');
  await answer(game, false);
  await game.do((g) => g.nav.back());
  await game.at('family');
  // the page is still on its way out
  await expect(game.page.getByTestId('account')).toHaveCount(0);

  // the figure of a grandchild, on the phone of a grandmother
  await game.do((g) => {
    const { nickname, avatar } = g.state().player.profile;
    const kid = { playerId: 'k', role: 'kid' as const, nickname, avatar, ageBand: 'kid' as const, level: 1 };
    g.stores.session.setState({
      role: 'adult',
      problem: null,
      emailVerified: true,
      family: { id: 'f', name: 'Raindrop', members: [kid] },
    });
  });
  await openAccount(game);
  await touch(game, 'account-child-k');
  await touch(game, 'account-child-figure');
  await game.picture('large-letters-figure');
  await touch(game, 'look-hair');
  await game.picture('large-letters-hair');
});
