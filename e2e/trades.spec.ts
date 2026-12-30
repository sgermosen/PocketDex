/** Two people trade a Brumigo: both show one, both look, both nod, and for a child a grown-up of its family says yes. */
import type { FriendInfo, OfferedCreature, TradeInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { addKid, becomeFriends, befriendOnServer, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { tremble } from './support/tremble.ts';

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

async function openTrades(game: Game): Promise<void> {
  await game.do((g) => g.nav.push('trades'));
  await game.at('trades');
}
/** Lays one of the own friends on the table, for the only other person. */
async function show(game: Game, uid: string): Promise<void> {
  await at(game, `offer-${uid}`).click();
  await at(game, 'show').click();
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

/** A grown-up and a child of one family, each with somebody who may move. */
async function atOneTable(mum: Game, anotherPhone: (options?: { age: 'kid' }) => Promise<Game>) {
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  return { kid, given: await befriendOnServer(kid), taken: await befriendOnServer(mum) };
}

test('a child and a grown-up trade: every light goes on, and both move at the same moment', async ({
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
  await expect(at(kid, 'table-wait')).toBeVisible();
  await kid.picture('shown', PHONES);

  await openTrades(mum);
  const [{ id }] = (await tables(mum)) as [TradeInfo];
  await mum.picture('list', PHONES);
  await at(mum, `trade-${id}`).click();
  await expect(at(mum, 'table-answer')).toBeVisible();
  await mum.picture('asked', PHONES);
  await at(mum, 'choose').click();
  await show(mum, taken.uid);
  await expect(at(mum, 'table-nod')).toBeVisible();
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

  await mum.do((g) => g.grownUp('yes'));
  await at(mum, 'sign').click();
  await mum.at('approvals');
  await expect(mum.page.getByTestId(/^question-/)).toHaveCount(1);
  await expect(at(mum, 'questions')).toContainText('Brave Lantern would like to trade with\u00a0you.');
  await expect(at(mum, 'know'), 'she does know herself').toHaveCount(0);
  await mum.picture('question', PHONES);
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
  await expect(at(kid, 'table-wait')).toBeVisible();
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
  await expect(at(kid, 'table-wait')).toBeVisible();
  const second = (await tables(mum)).find(({ status }) => status === 'open')!;
  await mum.do(
    (g, [id, giveUid]) => g.services.net.call('POST /v1/trades/:id/answer', { params: { id }, body: { giveUid } }),
    [second.id, taken.uid] as const,
  );
  await expect(at(kid, 'table-nod')).toBeVisible();
  await at(kid, 'not-this-time').click();
  await expect(at(kid, 'trades')).toBeVisible();
  await expect(kid.page.getByTestId(/^over-/), 'two times no with the same person is one line').toHaveCount(1);
  await kid.picture('ended', ALL);

  // and the grown-up of the child
  await at(kid, 'begin').click();
  await show(kid, given.uid);
  await expect(at(kid, 'table-wait')).toBeVisible();
  const third = (await tables(mum)).find(({ status }) => status === 'open')!;
  await mum.do(
    async (g, [id, giveUid, getUid]) => {
      await g.services.net.call('POST /v1/trades/:id/answer', { params: { id }, body: { giveUid } });
      await g.services.net.call('POST /v1/trades/:id/confirm', { params: { id }, body: { getUid } });
    },
    [third.id, taken.uid, given.uid] as const,
  );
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
  await expect(at(mum, 'table-wait')).toBeVisible();
  await openTrades(dad);
  await dad.page.getByTestId(/^trade-/).click();
  await at(dad, 'choose').click();
  await show(dad, taken.uid);
  await nod(dad);
  await expect(at(mum, 'sentence')).toContainText('has nodded.');
  // on a very small phone "Not this time" lies below "Not yet"
  await mum.page.setViewportSize(SIZES.small);
  await at(mum, 'nod').click();
  await tremble(at(mum, 'dialog-no'));
  await mum.page.waitForTimeout(500);
  expect((await tables(mum))[0], 'whoever is not sure yet has not left').toMatchObject({ status: 'answered' });
  await nod(mum);
  await mum.page.setViewportSize(SIZES.phone);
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
  const id = await kid.do(
    async (g, [to, giveUid]) => (await g.services.net.call('POST /v1/trades', { body: { to, giveUid } })).id,
    [await mum.do((g) => g.state().session.playerId!), given.uid] as const,
  );
  await mum.do(
    async (g, [id, giveUid, getUid]) => {
      await g.services.net.call('POST /v1/trades/:id/answer', { params: { id }, body: { giveUid } });
      await g.services.net.call('POST /v1/trades/:id/confirm', { params: { id }, body: { getUid } });
    },
    [id, taken.uid, given.uid] as const,
  );
  await kid.do(
    (g, [id, getUid]) => g.services.net.call('POST /v1/trades/:id/confirm', { params: { id }, body: { getUid } }),
    [id, taken.uid] as const,
  );

  const code = await dad.do((g) => g.stores.session.getState().friendCode!);
  await kid.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), code);

  await openQuestions(mum);
  const questions = mum.page.getByTestId(/^question-/);
  await expect(questions).toHaveCount(2);
  await expect(questions.nth(0)).toContainText('would like to trade with\u00a0you');
  await expect(questions.nth(1)).toContainText('would like to be friends with');
  await expect(questions.nth(1).getByTestId('know')).toBeVisible();
  await mum.picture('two-questions', ALL);
  // the card gets lower with its answer, and the other one comes up below the same finger
  const yes = questions.nth(0).getByTestId(/^yes-/);
  await tremble(yes, (await yes.getAttribute('data-testid'))!.replace('yes-', 'said-yes-'));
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
  await game.open();
  await signUp(game);
  const friend = (playerId: string, nickname: string): FriendInfo => ({
    playerId,
    nickname,
    avatar: DEFAULT_AVATAR,
    level: 3,
    family: false,
    status: 'friend',
  });
  let friends = [friend('kite', 'Kind Kite'), friend('ladybird', 'Lucky Ladybird')];
  await game.page.route(/\/v1\/friends$/, (route) => route.fulfill({ json: friends }));
  await openTrades(game);
  await at(game, 'whom-kite').click();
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
});

test('what has gone to sleep is one quiet line, and a rule that forbids it says who can change it', async ({
  game,
}) => {
  await game.open();
  await signUp(game);
  const me = (await game.state()).session.playerId!;
  const offer: OfferedCreature = {
    uid: 'c1',
    speciesId: 'soxolo',
    level: 3,
    prismatic: false,
    size: 'normal',
    metRealm: 'cozy-hollow',
  };
  const asleep: TradeInfo = {
    id: 'asleep',
    from: { playerId: me, nickname: 'Brave Lantern', offer, confirmed: false },
    to: { playerId: 'somebody', nickname: 'Kind Kite', offer: null, confirmed: false },
    status: 'expired',
    createdAt: Date.now(),
    expiresAt: Date.now(),
  };
  // a week does not pass in a test, so this one answer is made up
  await game.page.route(/\/v1\/trades$/, (route) => route.fulfill({ json: [asleep] }));
  await openTrades(game);
  await expect(at(game, 'over-asleep')).toContainText('The trade has gone to sleep. Nobody has lost anything.');
  await expect(at(game, 'begin')).toBeVisible();
  await game.picture('asleep', ALL);

  await game.do((g) => g.run({ type: 'safety.update', patch: { trading: 'off' } }, { parent: true }));
  await expect(at(game, 'trades')).toContainText('Trading is switched off. A grown-up can change it in the rules.');
  await expect(at(game, 'begin')).toHaveCount(0);
  await game.picture('switched-off', ALL);
});
