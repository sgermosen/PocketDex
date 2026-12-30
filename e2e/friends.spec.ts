/** Friends in other families: a code is the only way to each other, and a grown-up on each side says yes. */

import type { FriendInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { belowTheEdge } from './support/bars.ts';
import { addKid, becomeFriends, invite, joinAsGrownUp, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { tremble } from './support/tremble.ts';
import { listen, news } from './support/voice.ts';

const ALL = { also: ['small', 'tablet'] } as const;
type Pictures = Parameters<Game['picture']>[1];
const all: Pictures = { also: [...ALL.also] };

const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true }).last();
const playerOf = async (game: Game): Promise<string> => (await game.state()).session.playerId!;
const codeOf = (game: Game): Promise<string> => game.do((g) => g.stores.session.getState().friendCode!);
async function openFriends(game: Game): Promise<void> {
  await game.do((g) => g.nav.push('friends'));
  await game.at('friends');
}
/** The first time everybody reads the rules together. */
async function look(game: Game): Promise<void> {
  await at(game, 'find').click();
  const rules = at(game, 'read');
  await expect(rules.or(at(game, 'looking'))).toBeVisible();
  if (await rules.isVisible()) await rules.click();
  await expect(at(game, 'looking')).toBeVisible();
}
const scan = (game: Game, text: string) => game.do((g, code) => g.scan(code), text);
/** Everything that this phone tells the server about friends from now on. */
function sentBy({ page }: Game): string[] {
  const sent: string[] = [];
  page.on('request', (one) => {
    if (one.method() !== 'GET' && one.url().includes('/v1/friends')) sent.push(`${one.method()} ${one.url()}`);
  });
  return sent;
}
/** What the grown-up of a child says to the oldest question. */
const decide = (game: Game, approve: boolean): Promise<void> =>
  game.do(async (g, yes) => {
    const [question] = await g.services.net.call('GET /v1/approvals');
    await g.services.net.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve: yes } });
  }, approve);

test('one phone looks at the other, a grown-up on each side says yes, and then they sit together', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  const dad = await anotherPhone();
  await signUp(dad);
  const [kidId, dadId] = [await playerOf(kid), await playerOf(dad)];

  await openFriends(kid);
  await expect(at(kid, 'own-code')).toHaveText((await codeOf(kid)).replace(/^.{4}/, '$& '));
  const awake = await kid.do((g) => g.diary().awake);
  expect(awake.at(-1), 'nobody touches it while the other phone looks for the picture').toBe(true);
  await kid.picture('nobody-yet', all);
  await at(kid, 'find').click();
  await expect(at(kid, 'rules')).toBeVisible();
  await kid.picture('rules', all);
  await at(kid, 'read').click();
  await expect(at(kid, 'looking')).toBeVisible();
  await kid.picture('looking', all);
  await scan(kid, await codeOf(dad));
  await expect(at(kid, 'sent-both')).toBeVisible();
  await kid.picture('letter-sent', all);
  await at(kid, 'lovely').click();

  // the yes of a child is one half: over there nobody hears of it before the own grown-up has agreed
  const letter = at(kid, `letter-${dadId}`);
  await expect(letter).toContainText('Now your grown-up says yes or no.');
  await openFriends(dad);
  await expect(at(dad, 'own-card')).toBeVisible();
  await expect(at(dad, `asks-${kidId}`)).toHaveCount(0);
  await decide(mum, true);
  // nobody touches the phones, and both know it
  await expect(letter).toContainText('Your letter is on its way.');
  await expect(at(dad, `asks-${kidId}`)).toBeVisible();
  await dad.picture('asking', all);
  expect(await belowTheEdge(dad)).toEqual([]);
  // larger letters on a very small phone: nothing lies over the two answers
  await dad.page.setViewportSize(SIZES.small);
  for (const letters of [1.15, 1.3, 2]) {
    await dad.do((g, times) => g.letters(times), letters);
    await dad.settled();
    for (const which of ['yes', 'no'])
      await expect(at(dad, `${which}-${kidId}`), `${which} is seen with letters of ${letters}`).toBeInViewport({
        ratio: 0.9,
      });
  }
  await dad.page.screenshot({ path: '.shots/friends/asking-large.png' });
  await dad.do((g) => g.letters(1));
  await dad.page.setViewportSize(SIZES.phone);
  await letter.click();
  await expect(at(kid, 'take-back')).toBeVisible();
  await dad.do((g) => g.grownUp('yes'));
  await at(dad, `yes-${kidId}`).click();
  await expect(at(dad, `friend-${kidId}`)).toBeVisible();
  await expect(at(kid, 'take-back'), 'nobody ends the new friendship with a late touch').toHaveCount(0);
  await expect(at(kid, `friend-${dadId}`)).toBeVisible();
  await expect(letter).toHaveCount(0);

  // three touches end it, and nobody over there gets a message
  await at(kid, `friend-${dadId}`).click();
  await kid.picture('friend', all);
  await at(kid, 'end').click();
  await kid.picture('ending', { languages: ['en'], also: ['small'] });
  // on a small phone "Send a gift" lies below the no
  await kid.page.setViewportSize(SIZES.small);
  await kid.settled();
  await tremble(at(kid, 'dialog-no'));
  await kid.settled();
  expect((await kid.state()).screen, 'the second touch after an answer leads nowhere').toBe('friends');
  await kid.page.setViewportSize(SIZES.phone);
  await at(kid, 'end').click();
  await at(kid, 'dialog-yes').click();
  await expect(at(kid, `friend-${dadId}`)).toHaveCount(0);
  await expect(at(dad, `friend-${kidId}`)).toHaveCount(0);
  await expect(dad.page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
  await expect(at(dad, 'own-card')).toBeVisible();
});

test('a wrong picture is nobody’s fault, and the page says which one is right', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  await openFriends(kid);
  await look(kid);

  await scan(kid, 'https://example.com/a-stranger');
  await expect(at(kid, 'looking')).toContainText('That is another kind of picture.');
  await expect(kid.page.getByText('a-stranger')).toHaveCount(0);
  await kid.picture('another-picture', all);
  expect(await belowTheEdge(kid, '[data-testid=scan-words]')).toEqual([]);
  const key = await invite(mum);
  await scan(kid, `mirabrilla://join/${key}`);
  await expect(at(kid, 'looking')).toContainText(/joining a family|another kind of picture/);
  await scan(kid, await codeOf(kid));
  await expect(at(kid, 'looking')).toContainText('That is your own picture.');
  await scan(kid, '2345BCDF');
  await expect(at(kid, 'looking')).toContainText('Nobody has this code.');

  // without a connection the same code can be sent once more, without holding the phones together again
  const dad = await anotherPhone();
  await signUp(dad);
  await kid.do((g) => g.offline(true));
  await scan(kid, await codeOf(dad));
  await expect(at(kid, 'again')).toBeVisible();
  await kid.picture('no-connection', all);
  await kid.do((g) => g.offline(false));
  await at(kid, 'again').click();
  await expect(at(kid, 'sent-both')).toBeVisible();
  await at(kid, 'lovely').click();

  // somebody of the own family is no stranger
  await look(kid);
  await scan(kid, await codeOf(mum));
  await expect(at(kid, 'sent-relative')).toBeVisible();
  await kid.picture('relative', all);
});

test('a yes on the phone of a grown-up needs the grown-up, because a child often has it in its hands', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  await signUp(mum);
  const aunt = await anotherPhone();
  await signUp(aunt);
  const mumId = await playerOf(mum);
  const [letters, answers] = [sentBy(mum), sentBy(aunt)];

  await openFriends(mum);
  await look(mum);
  await mum.do((g) => g.grownUp('no'));
  await scan(mum, await codeOf(aunt));
  await expect(at(mum, 'looking')).toContainText('This one is for your grown-up.');
  await mum.picture('only-a-grown-up', all);
  expect(letters, 'nothing has left the phone').toEqual([]);
  // she comes and says yes, but the postman is asleep. The same letter needs no second answer
  await mum.do((g) => {
    g.grownUp('yes');
    g.offline(true);
  });
  await expect(at(mum, 'again')).toHaveAccessibleName(/^Ask your grown.up$/);
  await at(mum, 'again').click();
  await expect(at(mum, 'looking')).toContainText('The postman is asleep.');
  await mum.do((g) => {
    g.grownUp('no');
    g.offline(false);
  });
  await at(mum, 'again').click();
  await expect(at(mum, 'sent-other')).toBeVisible();

  await openFriends(aunt);
  await aunt.do((g) => g.grownUp('no'));
  const yes = at(aunt, `yes-${mumId}`);
  await yes.click();
  await aunt.settled();
  await expect(yes, 'the question stays where it is').toBeEnabled();
  await aunt.do((g) => g.grownUp('yes'));
  await yes.click();
  await expect(at(aunt, `friend-${mumId}`)).toBeVisible();
  expect(answers, 'only the second touch has said something').toHaveLength(1);
});

test('a grown-up types the code, and the letter can be taken back', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  const dad = await anotherPhone();
  await signUp(dad);
  const dadId = await playerOf(dad);
  await openFriends(kid);
  await look(kid);

  await kid.do((g) => g.grownUp('no'));
  await at(kid, 'type').click();
  await expect(at(kid, 'typing')).toHaveCount(0);
  await kid.do((g) => g.grownUp('yes'));
  await at(kid, 'type').click();
  await expect(at(kid, 'typing')).toBeVisible();
  await kid.picture('typing', all);
  // the way back of the phone leads to the camera, and not out of the whole sheet
  await kid.do((g) => g.phoneBack());
  await expect(at(kid, 'looking')).toBeVisible();
  await at(kid, 'type').click();
  await at(kid, 'code').fill('BCD');
  await at(kid, 'send').click();
  await expect(at(kid, 'typing')).toContainText('A code has eight signs');
  // as people write it: in two halves and in small letters
  await at(kid, 'code').fill((await codeOf(dad)).replace(/^.{4}/, '$& ').toLowerCase());
  await at(kid, 'send').click();
  await expect(at(kid, 'sent-both')).toBeVisible();
  await at(kid, 'lovely').click();

  const letter = at(kid, `letter-${dadId}`);
  await letter.click();
  await expect(at(kid, 'letter')).toBeVisible();
  await kid.picture('letter', all);
  await at(kid, 'take-back').click();
  await expect(letter).toHaveCount(0);
  await kid.at('friends');

  // the second one arrives, and over there somebody says no: it is gone on both phones, and no word says why
  await kid.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), await codeOf(dad));
  await decide(mum, true);
  await expect(letter).toContainText('Your letter is on its way.');
  await letter.click();
  await expect(at(kid, 'letter')).toBeVisible();
  await openFriends(dad);
  const no = at(dad, `no-${await playerOf(kid)}`);
  await no.click();
  await expect(no).toHaveCount(0);
  await expect(at(kid, 'letter'), 'nobody can take back what is not there any more').toHaveCount(0);
  await expect(letter).toHaveCount(0);
  await expect(kid.page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
  await expect(at(kid, 'own-card'), 'only the letter has closed').toBeVisible();
});

test('a grown-up looks after the friends of a child, and ends one of them', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(120_000);
  await mum.open();
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  const [aunt, dad] = [await anotherPhone(), await anotherPhone()];
  await signUp(aunt);
  await signUp(dad);
  const [kidId, auntId, dadId] = [await playerOf(kid), await playerOf(aunt), await playerOf(dad)];
  // the aunt is a friend, the letter to dad still needs a yes, and the grown-up has a friend of her own
  await kid.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), await codeOf(aunt));
  await decide(mum, true);
  await aunt.do((g, id) => g.services.net.call('POST /v1/friends/:id/accept', { params: { id } }), kidId);
  await kid.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), await codeOf(dad));
  await becomeFriends(mum, aunt);

  await openFriends(mum);
  await expect(at(mum, `friend-${auntId}`)).toBeVisible();
  await mum.picture('with-children', all);
  await mum.do((g) => {
    g.parent(false);
    g.grownUp('no');
  });
  await at(mum, `child-${kidId}`).click();
  await expect(at(mum, 'child-friends')).toHaveCount(0);
  await mum.do((g) => g.grownUp('yes'));
  await at(mum, `child-${kidId}`).click();
  await expect(at(mum, `line-${auntId}`)).toBeVisible();
  await expect(at(mum, `line-${dadId}`)).toContainText('Needs your yes or no.');
  await mum.picture('friends-of-a-child', all);
  await openFriends(kid);
  await expect(at(kid, `friend-${auntId}`)).toBeVisible();
  await at(mum, `end-${auntId}`).click();
  await at(mum, 'dialog-yes').click();
  await expect(at(mum, `line-${auntId}`)).toHaveCount(0);
  await expect(at(kid, `friend-${auntId}`), 'the child sees it without touching anything').toHaveCount(0);
  await at(mum, 'child-friends').getByTestId('back').click();
  await expect(at(mum, `friend-${auntId}`), 'her own friend stays').toBeVisible();
});

test('a finger that trembles answers one question, and never the next one as well', async ({ game }) => {
  await game.open();
  await signUp(game);
  // a family for each of them would take minutes, so whoever asks is made up
  let asking = ['kite', 'ladybird', 'otter'].map(
    (playerId): FriendInfo => ({
      playerId,
      nickname: 'Kind Kite',
      avatar: DEFAULT_AVATAR,
      level: 0,
      family: false,
      status: 'incoming',
    }),
  );
  const answered: string[] = [];
  await game.page.route(/\/v1\/friends(\/|$)/, async (route) => {
    const [, , , id] = new URL(route.request().url()).pathname.split('/');
    if (id) answered.push(id);
    asking = asking.filter(({ playerId }) => playerId !== id);
    await route.fulfill({ json: id ? { ok: true } : asking });
  });
  await openFriends(game);
  // without one card the page is shorter: it slides down, and the "No" of the first one comes to lie below the finger
  await tremble(at(game, 'no-ladybird'), { gone: 'asks-ladybird' });
  await game.settled();
  expect(answered).toEqual(['ladybird']);
  await expect(at(game, 'asks-kite')).toBeVisible();
  // after a moment every answer counts again
  await at(game, 'no-kite').click();
  await expect(at(game, 'asks-kite')).toHaveCount(0);
});

test('without an account there is one letter for the grown-up, and one without a confirmed address goes back to it', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  // both ways lead through the door of the grown-ups
  await game.do((g) => g.grownUp('yes'));
  await openFriends(game);
  await expect(at(game, 'guest-letter')).toBeVisible();
  await expect(at(game, 'find')).toHaveCount(0);
  await game.picture('guest', all);
  expect(await belowTheEdge(game)).toEqual([]);
  await at(game, 'guest-letter').click();
  await game.at('account');
  await game.do((g) => g.nav.reset('globe'));

  await signUp(game, { confirmed: false });
  await openFriends(game);
  await at(game, 'find').click();
  await expect(at(game, 'unconfirmed')).toBeVisible();
  await game.picture('unconfirmed', all);
  expect(await belowTheEdge(game)).toEqual([]);
  await at(game, 'to-letter').click();
  await game.at('account');
});

test('whoever cannot read hears who asks, and both grown-ups of a family may have friends of their own', async ({
  game: mum,
  anotherPhone,
}) => {
  const said = await listen(mum);
  await mum.open();
  await signUp(mum);
  await mum.do((g) => g.stores.device.getState().change({ readAloud: true }));
  const granddad = await anotherPhone();
  await joinAsGrownUp(mum, granddad);
  const aunt = await anotherPhone();
  await signUp(aunt);
  const auntId = await playerOf(aunt);
  const hears = (words: RegExp) => expect.poll(async () => (await said()).at(-1)).toMatch(words);

  await openFriends(mum);
  await expect(at(mum, 'own-card')).toBeVisible();
  await hears(/^Friends are people we\sknow\./);
  await mum.text('Show this to').click();
  await hears(/^Show this to somebody you\sknow\.$/);
  for (const phone of [mum, granddad])
    await aunt.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), await codeOf(phone));
  await expect(at(mum, `asks-${auntId}`)).toBeVisible();
  await hears(/Would like to be friends\.\sDo you know each\sother\?$/);
  await expect(news(mum, 'Would like to be friends.'), 'the reader of the phone says it as well').toBeVisible();
  await mum.do((g) => g.grownUp('yes'));
  await at(mum, `yes-${auntId}`).click();
  await expect(at(mum, `friend-${auntId}`)).toBeVisible();
  // the yes of one is not the yes of the other
  await openFriends(granddad);
  await expect(at(granddad, `asks-${auntId}`)).toBeVisible();
  await expect(at(granddad, `friend-${auntId}`)).toHaveCount(0);
});
