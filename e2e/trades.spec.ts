/** Two people trade a Brumigo: both show one, both look, both nod, and for a child a grown-up of its family says yes. */

import type { ApprovalInfo, FriendInfo, OfferedCreature, TradeInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { belowTheEdge } from './support/bars.ts';
import { addKid, becomeFriends, befriendOnServer, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { tremble } from './support/tremble.ts';
import { listen } from './support/voice.ts';

type Pictures = NonNullable<Parameters<Game['picture']>[1]>;
const ALL: Pictures = { also: ['small', 'tablet'] };
/** For what a tablet shows in the same way as a phone. */
const PHONES: Pictures = { also: ['small'] };

const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true }).last();
const tables = (game: Game): Promise<TradeInfo[]> => game.do((g) => g.services.net.call('GET /v1/trades'));
const livesWith = async (game: Game, uid: string): Promise<boolean> => uid in (await game.state()).player.creatures;
/** Everybody who came to this player by a trade. */
const moved = async (game: Game) =>
  Object.values((await game.state()).player.creatures).filter(({ origin }) => origin === 'trade');

/** What only a week, months of play or two families at one moment would bring is made up. */
const friend = (playerId: string, nickname: string): FriendInfo => ({
  playerId,
  nickname,
  avatar: DEFAULT_AVATAR,
  level: 2,
  family: false,
  status: 'friend',
});
const KITE = { playerId: 'kite', nickname: 'Kind Kite' };
const offer = (uid: string, speciesId: string, level = 3): OfferedCreature => ({
  uid,
  speciesId,
  level,
  prismatic: false,
  size: 'normal',
  metRealm: 'cozy-hollow',
});
/** Both have shown somebody, and nobody has nodded yet. */
const answered = (me: string, mine: OfferedCreature, theirs: OfferedCreature): TradeInfo => ({
  id: 'far',
  from: { playerId: me, nickname: 'Merry Otter', offer: mine, confirmed: false },
  to: { ...KITE, offer: theirs, confirmed: false },
  status: 'answered',
  createdAt: Date.now(),
  expiresAt: Date.now() + 86_400_000,
});

async function openTrades(game: Game): Promise<void> {
  await game.do((g) => g.nav.push('trades'));
  await game.at('trades');
}
/** Lays one of the own friends on the table, for the only other person. "Not this time" comes to lie where "Show it" was. */
async function show(game: Game, uid: string, then: 'table-wait' | 'table-nod' = 'table-wait'): Promise<void> {
  await at(game, `offer-${uid}`).click();
  await tremble(at(game, 'show'), then);
  await expect(at(game, 'not-this-time'), 'a second touch has not taken it back').toBeEnabled();
}
async function nod(game: Game): Promise<void> {
  await at(game, 'nod').click();
  await at(game, 'dialog-yes').click();
}
async function openQuestions(game: Game): Promise<void> {
  await game.do((g) => {
    g.grownUp('yes');
    g.nav.push('approvals');
  });
  await game.at('approvals');
}

/** What one phone does without a touch, when a test looks at something else. */
async function showOnServer(game: Game, to: Game, giveUid: string): Promise<string> {
  const whom = await to.do((g) => g.state().session.playerId!);
  const { id } = await game.do(
    (g, [to, giveUid]) => g.services.net.call('POST /v1/trades', { body: { to, giveUid } }),
    [whom, giveUid] as const,
  );
  return id;
}
const answerOnServer = (game: Game, id: string, giveUid: string): Promise<TradeInfo> =>
  game.do(
    (g, [id, giveUid]) => g.services.net.call('POST /v1/trades/:id/answer', { params: { id }, body: { giveUid } }),
    [id, giveUid] as const,
  );
const nodOnServer = (game: Game, id: string, getUid: string): Promise<TradeInfo> =>
  game.do(
    (g, [id, getUid]) => g.services.net.call('POST /v1/trades/:id/confirm', { params: { id }, body: { getUid } }),
    [id, getUid] as const,
  );

/** A grown-up and a child of one family, each with somebody who may move. */
async function atOneTable(mum: Game, anotherPhone: (options?: { age: 'kid' }) => Promise<Game>) {
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  return { kid, given: await befriendOnServer(kid), taken: await befriendOnServer(mum) };
}

test('a child and a grown-up trade: from the first touch until both have nodded', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  const { kid, given, taken } = await atOneTable(mum, anotherPhone);

  // nobody else sits at this table, so the first page is already the one with the own friends
  await openTrades(kid);
  await expect(at(kid, 'choose-friend')).toBeVisible();
  await kid.picture('choose', ALL);
  await show(kid, given.uid);
  await kid.picture('shown', PHONES);

  await openTrades(mum);
  const [{ id }] = (await tables(mum)) as [TradeInfo];
  await mum.picture('list', PHONES);
  await at(mum, `trade-${id}`).click();
  await expect(at(mum, 'table-answer')).toBeVisible();
  await mum.picture('asked', PHONES);
  await at(mum, 'choose').click();
  // the way back of the phone leads one page back at a time, as the arrow does
  await expect(at(mum, 'choose-friend')).toBeVisible();
  await mum.do((g) => g.phoneBack());
  await expect(at(mum, 'table-answer')).toBeVisible();
  await mum.do((g) => g.phoneBack());
  await at(mum, `trade-${id}`).click();
  await at(mum, 'choose').click();
  await show(mum, taken.uid, 'table-nod');
  // nobody touches the other phone, and the light goes on there, too
  await expect(at(kid, 'table-nod')).toBeVisible();
  await kid.picture('answered', ALL);

  await at(kid, 'nod').click();
  await expect(at(kid, 'dialog')).toContainText('Your page in the album stays.');
  await kid.picture('honest', PHONES);
  await at(kid, 'dialog-no').click();
  await expect(at(kid, 'table-nod'), 'a wrong touch has changed nothing').toBeVisible();
  await nod(kid);
  await expect(at(kid, 'table-wait')).toBeVisible();
  await expect(at(mum, 'sentence')).toHaveText('Brave Lantern has nodded.');
  await nod(mum);
  await expect(at(mum, 'table-sign'), 'she is the grown-up who is asked').toBeVisible();
  await mum.picture('sign', ALL);
  await expect(at(kid, 'table-grownUp')).toBeVisible();
  await kid.picture('grown-up', PHONES);
  expect(await livesWith(kid, given.uid)).toBe(true);
  expect(await livesWith(mum, taken.uid)).toBe(true);
});

test('the last light: she says yes right at the table, and both move at the same moment', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  const { kid, given, taken } = await atOneTable(mum, anotherPhone);
  const id = await showOnServer(kid, mum, given.uid);
  await answerOnServer(mum, id, taken.uid);
  for (const phone of [kid, mum]) {
    await phone.do((g, id) => g.nav.push('trades', { id }), id);
    await nod(phone);
  }

  await mum.do((g) => g.grownUp('yes'));
  await at(mum, 'sign').click();
  await mum.at('approvals');
  await expect(mum.page.getByTestId(/^question-/)).toHaveCount(1);
  await expect(at(mum, 'questions')).toContainText('Brave Lantern would like to trade with\u00a0you.');
  await expect(at(mum, 'know'), 'she does know herself').toHaveCount(0);
  await mum.picture('question', PHONES);
  expect(await belowTheEdge(mum), 'both answers are seen with the question').toEqual([]);
  await mum.page.getByTestId(/^yes-/).click();
  await expect(mum.page.getByTestId(/^said-yes-/)).toBeVisible();
  await at(mum, 'questions').getByTestId('back').click();
  await expect(at(mum, 'look'), 'she comes back to the table, and somebody has moved in').toBeVisible();

  await expect(at(kid, 'look')).toBeVisible();
  await kid.picture('arrived', ALL);
  const [arrived] = await moved(kid);
  expect(arrived).toMatchObject({ speciesId: taken.speciesId, size: taken.size, prismatic: taken.prismatic });
  expect(await moved(mum)).toMatchObject([{ speciesId: given.speciesId }]);
  expect(await livesWith(kid, given.uid)).toBe(false);
  expect(await livesWith(mum, taken.uid)).toBe(false);
  expect((await kid.state()).player.album[given.speciesId]?.purified, 'the page in the album stays').toBeGreaterThan(0);
  await at(kid, 'look').click();
  await kid.at('creature');
});

test('a no needs no reason, from both sides and at any time', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  const { kid, given, taken } = await atOneTable(mum, anotherPhone);

  // whoever was asked
  await openTrades(kid);
  await show(kid, given.uid);
  const [first] = (await tables(mum)) as [TradeInfo];
  await mum.do((g, id) => g.nav.push('trades', { id }), first.id);
  await at(mum, 'not-this-time').click();
  await expect(at(mum, 'trades')).toBeVisible();
  await expect(at(kid, 'sentence')).toHaveText('Not this time. Everybody stayed at home.');
  await kid.picture('not-this-time', ALL);
  await at(kid, 'ok').click();

  // whoever has begun, after the other one has answered
  await at(kid, 'begin').click();
  await show(kid, given.uid);
  const second = (await tables(mum)).find(({ status }) => status === 'open')!;
  await answerOnServer(mum, second.id, taken.uid);
  await expect(at(kid, 'table-nod')).toBeVisible();
  await at(kid, 'not-this-time').click();
  await expect(at(kid, 'trades')).toBeVisible();
  await expect(kid.page.getByTestId(/^over-/), 'two times no with the same person is one line').toHaveCount(1);
  await kid.picture('ended', ALL);

  // and the grown-up of the child
  await at(kid, 'begin').click();
  await show(kid, given.uid);
  const third = (await tables(mum)).find(({ status }) => status === 'open')!;
  await answerOnServer(mum, third.id, taken.uid);
  await nodOnServer(mum, third.id, given.uid);
  await expect(at(kid, 'sentence')).toContainText('has nodded.');
  await nod(kid);
  await expect(at(kid, 'table-grownUp')).toBeVisible();
  await openQuestions(mum);
  await mum.page.getByTestId(/^no-/).click();
  await expect(mum.page.getByTestId(/^said-no-/)).toHaveText('Tell Brave Lantern why. It sounds better from you.');
  await mum.picture('after-a-no', ALL);
  await expect(at(kid, 'ok')).toBeVisible();

  expect(await livesWith(kid, given.uid)).toBe(true);
  expect(await livesWith(mum, taken.uid)).toBe(true);
  expect([...(await moved(kid)), ...(await moved(mum))]).toEqual([]);
});

test('two grown-ups of two families trade, and no name of a Brumigo travels along', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const dad = await anotherPhone();
  await signUp(dad);
  await becomeFriends(mum, dad);
  const [given, taken] = [await befriendOnServer(mum), await befriendOnServer(dad)];
  await mum.do(async (g, uid) => {
    g.run({ type: 'creature.rename', uid, nickname: 'Zebra' });
    await g.stores.game.getState().syncNow();
  }, given.uid);
  expect((await mum.state()).player.creatures[given.uid]?.nickname).toBe('Zebra');
  const heard: string[] = [];
  dad.page.on('response', async (reply) => {
    if (reply.url().includes('/v1/')) heard.push(await reply.text().catch(() => ''));
  });

  await openTrades(mum);
  await show(mum, given.uid);
  await openTrades(dad);
  await dad.page.getByTestId(/^trade-/).click();
  await at(dad, 'choose').click();
  await show(dad, taken.uid, 'table-nod');
  await nod(dad);
  await expect(at(mum, 'sentence')).toContainText('has nodded.');
  await nod(mum);
  // both are grown up: nobody else has to be asked
  await expect(at(mum, 'look')).toBeVisible();
  await expect(at(dad, 'look')).toBeVisible();
  expect(await moved(dad)).toMatchObject([{ speciesId: given.speciesId }]);
  expect((await moved(dad))[0]!.nickname).toBeUndefined();
  expect(heard.length).toBeGreaterThan(3);
  expect(heard.join()).not.toContain('Zebra');
});

test('two children ask, and each of them gets an own answer', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const [kid, dad] = [await anotherPhone({ age: 'kid' }), await anotherPhone()];
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  await signUp(dad);
  const [given, taken] = [await befriendOnServer(kid), await befriendOnServer(mum)];
  // one question about a trade, and one about a friend
  const id = await showOnServer(kid, mum, given.uid);
  await answerOnServer(mum, id, taken.uid);
  await nodOnServer(mum, id, given.uid);
  await nodOnServer(kid, id, taken.uid);

  const code = await dad.do((g) => g.stores.session.getState().friendCode!);
  await kid.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), code);

  await openQuestions(mum);
  const questions = mum.page.getByTestId(/^question-/);
  await expect(questions).toHaveCount(2);
  await expect(questions.nth(0)).toContainText('would like to trade with\u00a0you');
  await expect(questions.nth(1)).toContainText('would like to be friends with');
  // the name is an invented one: the card says how to find out who it is, and what the yes opens
  await expect(questions.nth(1).getByTestId('know')).toContainText(/Ask them first: is .+\syours\?/);
  await expect(questions.nth(1)).toContainText('both families can also cheer together');
  await expect(questions.nth(0)).not.toContainText('cheer together');
  await mum.picture('two-questions', ALL);
  // the card gets lower with its answer, and with some names the other "Yes" comes up below the same finger
  const [yes, other] = [questions.nth(0).getByTestId(/^yes-/), questions.nth(1).getByTestId(/^yes-/)];
  await tremble(yes, (await yes.getAttribute('data-testid'))!.replace('yes-', 'said-yes-'), other);
  await expect(questions, 'the other one is not answered along with it').toHaveCount(1);
  await questions.getByTestId(/^no-/).click();
  await expect(mum.page.getByTestId(/^said-no-/)).toBeVisible();
  await expect.poll(async () => (await moved(kid)).length).toBe(1);
  const friends = await kid.do((g) => g.services.net.call('GET /v1/friends', {}));
  expect(
    friends.filter(({ family }) => !family),
    'only the own family sits at the table of the child',
  ).toEqual([]);
});

test('whoever leaves while a Brumigo is chosen is not replaced without a word', async ({ game }) => {
  const said = await listen(game);
  const hears = (words: RegExp) => expect.poll(async () => (await said()).at(-1)).toMatch(words);
  await game.open();
  await signUp(game);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  let friends = [friend('kite', 'Kind Kite'), friend('ladybird', 'Lucky Ladybird')];
  await game.page.route(/\/v1\/friends$/, (route) => route.fulfill({ json: friends }));
  await openTrades(game);
  await hears(/^With whom\?$/);
  await at(game, 'whom-kite').click();
  await hears(/^Kind Kite$/);
  await at(game, 'next').click();
  await expect(at(game, 'choose-friend')).toBeVisible();
  await hears(/^Everybody stays with\syou\. Your team/);
  await game.do((g) => g.phoneBack());
  await expect(at(game, 'whom-kite'), 'the page before still knows who it was').toHaveAttribute('aria-checked', 'true');
  await at(game, 'next').click();
  await expect(at(game, 'choose-friend')).toBeVisible();
  // the phone was in a pocket for a moment, and the first one has gone
  friends = friends.slice(1);
  for (const state of ['hidden', 'visible'])
    await game.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { value: now, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await expect(at(game, 'trade-whom')).toBeVisible();
  await expect(at(game, 'whom-ladybird'), 'the only one is chosen at once').toHaveAttribute('aria-checked', 'true');
  await at(game, 'next').click();
  await expect(at(game, 'choose-friend')).toBeVisible();
  // with one person there was no page before this one
  await game.do((g) => g.phoneBack());
  await game.at('globe');
});

test('whoever has a lower level in the new home is shown with it, before anybody nods', async ({ game }) => {
  await game.open();
  await signUp(game);
  const kid = await addKid(game, { name: 'Brave Lantern' });
  const me = (await game.state()).session.playerId!;
  const table = (mine: number, theirs: number): TradeInfo =>
    answered(me, offer('mine', 'soxolo', mine), offer('theirs', 'snoozle', theirs));
  const question: ApprovalInfo = {
    id: 'far',
    kind: 'trade',
    kid: { playerId: kid.id, nickname: kid.name },
    title: '',
    detail: '',
    createdAt: Date.now(),
    other: { ...KITE, avatar: DEFAULT_AVATAR },
    trade: { give: offer('mine', 'soxolo', 3), get: offer('theirs', 'snoozle', 12) },
  };
  let now = table(3, 12);
  await game.page.route(/\/v1\/friends$/, (route) => route.fulfill({ json: [friend('kite', 'Kind Kite')] }));
  await game.page.route(/\/v1\/trades$/, (route) => route.fulfill({ json: [now] }));
  await game.page.route(/\/v1\/approvals$/, (route) => route.fulfill({ json: [question] }));
  await game.page.route(/\/v1\/me$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), pendingApprovals: 1 } });
  });

  // with a new keeper nobody is further than level 7
  await game.do((g) => g.nav.push('trades', { id: 'far' }));
  await expect(at(game, 'other')).toContainText('Level 7 with you');
  await expect(at(game, 'mine')).toContainText('Level 3');
  await game.picture('lower-with-me', ALL);
  await at(game, 'nod').click();
  await expect(at(game, 'dialog')).toContainText('It begins at level 7');
  await game.picture('lower-honest', PHONES);
  await at(game, 'dialog-no').click();

  now = table(12, 3);
  await game.do((g) => {
    g.nav.reset('globe');
    g.nav.push('trades', { id: 'far' });
  });
  await expect(at(game, 'other')).toContainText('Level 3');
  await expect(at(game, 'mine'), 'at home it keeps its level').toContainText('Level 12');
  await at(game, 'nod').click();
  await expect(at(game, 'dialog')).toContainText('moves in with Kind Kite and begins at level 9 there');
  await game.picture('lower-there', PHONES);
  await at(game, 'dialog-no').click();

  await openQuestions(game);
  await expect(at(game, 'question-far')).toContainText('Begins at level\u00a07');
  await game.picture('lower-question', ALL);
  expect(await belowTheEdge(game), 'also with everything that a question can have').toEqual([]);
});

test('whoever nods too late sees what has become of the table, and no word is wrong there', async ({ game }) => {
  const said = await listen(game);
  await game.open({ size: 'small' });
  await signUp(game);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  const me = (await game.state()).session.playerId!;
  const before = answered(me, offer('mine', 'soxolo'), offer('theirs', 'snoozle'));
  let now = before;
  let after = before;
  let refuse = true;
  await game.page.route(/\/v1\/friends$/, (route) => route.fulfill({ json: [friend('kite', 'Kind Kite')] }));
  await game.page.route(/\/v1\/trades$/, (route) => route.fulfill({ json: [now] }));
  await game.page.route(/\/v1\/trades\/far\/confirm$/, (route) => {
    now = after;
    return refuse
      ? route.fulfill({ status: 409, json: { error: 'conflict', message: 'made up' } })
      : route.abort('connectionreset');
  });
  const sitDown = async (table: TradeInfo): Promise<void> => {
    now = table;
    await game.do((g, id) => {
      g.nav.reset('globe');
      g.nav.push('trades', { id });
    }, table.id);
  };
  const nodAt = async (next: TradeInfo): Promise<void> => {
    after = next;
    await sitDown(before);
    await nod(game);
  };

  // on so small a phone the sentence has no room. Whoever cannot see finds it on the lights, and hears it when it changes
  await sitDown(before);
  await expect(at(game, 'lights')).toHaveAccessibleName(/^Kind Kite has answered\. .+ Both nod: now\./);
  await expect(at(game, 'lights')).toHaveAttribute('aria-live', 'polite');

  // the other one had enough while the question was open
  await nodAt({ ...before, status: 'cancelled' });
  await expect(at(game, 'table-over')).toBeVisible();
  await expect(at(game, 'sentence')).toHaveText('Not this time. Everybody stayed at home.');
  await game.settled();
  await expect(at(game, 'note')).toHaveCount(0);

  // or shows somebody else now. It is said, because the sticker alone may not be noticed
  await nodAt({ ...before, to: { ...before.to, offer: offer('other', 'plumpo') } });
  await expect(at(game, 'note')).toHaveText('Look, there is somebody else on the table now.');
  await expect.poll(async () => (await said()).at(-1)).toMatch(/^Look, there is somebody else on the table\snow\.$/);
  await game.picture('somebody-else');

  // the nod has arrived, and only the answer to it was lost: what the postman has to say is over then
  refuse = false;
  await nodAt({ ...before, from: { ...before.from, confirmed: true } });
  await expect(at(game, 'table-wait')).toBeVisible({ timeout: 15_000 });
  await game.settled();
  await expect(at(game, 'note')).toHaveCount(0);

  // nobody agrees to a surprise: whoever is not in this version of the game cannot be nodded at
  await sitDown({ ...before, id: 'near', to: { ...before.to, offer: offer('new', 'somebody-of-tomorrow') } });
  await expect(at(game, 'newer')).toBeVisible();
  await expect(at(game, 'nod')).toBeDisabled();
  await expect.poll(async () => (await said()).at(-1)).toMatch(/Somebody from a newer game lies here\./);
  await game.picture('newer', ALL);
  expect(await belowTheEdge(game, '[data-testid=newer]'), 'nobody has to look for the reason').toEqual([]);
});

test('what has gone to sleep is one quiet line, and a rule that forbids it says who can change it', async ({
  game,
}) => {
  const said = await listen(game);
  await game.open();
  await signUp(game);
  const me = (await game.state()).session.playerId!;
  const { from, to, ...table } = answered(me, offer('mine', 'soxolo'), offer('theirs', 'snoozle'));
  const asleep: TradeInfo = { ...table, id: 'asleep', from, to: { ...to, offer: null }, status: 'expired' };
  await game.page.route(/\/v1\/trades$/, (route) => route.fulfill({ json: [asleep] }));
  await openTrades(game);
  await expect(at(game, 'over-asleep')).toContainText('The trade has gone to sleep. Nobody has lost anything.');
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await at(game, 'over-asleep').click();
  await expect.poll(async () => (await said()).at(-1)).toMatch(/^Kind Kite\. The trade has gone to sleep\./);
  await expect(at(game, 'begin')).toBeVisible();
  await game.picture('asleep', ALL);

  await game.do((g) => g.run({ type: 'safety.update', patch: { trading: 'off' } }, { parent: true }));
  await expect(at(game, 'trades')).toContainText('Trading is switched off. A grown-up can change it in the rules.');
  await expect(at(game, 'begin')).toHaveCount(0);
  await game.picture('switched-off', ALL);
});
