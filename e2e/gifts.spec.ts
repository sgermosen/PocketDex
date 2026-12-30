/** Parcels: one of twelve pictures and perhaps a treat. Whoever cannot read sends one, and shakes another one open. */

import type { EmoteId } from '@game/core';
import { belowTheEdge } from './support/bars.ts';
import { front } from './support/everybody.ts';
import { addKid, becomeFriends, pair, signUp } from './support/family.ts';
import { unreachable } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { tremble } from './support/tremble.ts';
import { doubleTap, listen, news } from './support/voice.ts';

const all: Parameters<Game['picture']>[1] = { also: ['small', 'tablet'] };
const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true }).last();
const playerOf = async (game: Game): Promise<string> => (await game.state()).session.playerId!;
const inBag = async (game: Game, item: string): Promise<number> => (await game.state()).player.bag[item] ?? 0;
const heard = (game: Game) => game.do((g) => g.diary().sounds);
async function openGifts(game: Game): Promise<void> {
  await game.do((g) => g.nav.push('gifts'));
  await game.at('gifts');
}
const give = (game: Game, to: string, emote: EmoteId, item?: string) =>
  game.do((g, body) => g.services.net.call('POST /v1/gifts', { body }), { to, emote, ...(item ? { item } : {}) });
/** What the server keeps for this player until it is opened. */
const waiting = (game: Game) => game.do((g) => g.services.net.call('GET /v1/gifts'));
const endFriendship = (game: Game, other: string) =>
  game.do((g, id) => g.services.net.call('DELETE /v1/friends/:id', { params: { id } }), other);

/** One finger pulls it to and fro, as a child does. */
async function shake(game: Game): Promise<void> {
  const box = await at(game, 'parcel').boundingBox();
  if (!box) throw new Error('No parcel is on the screen');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await game.page.mouse.move(x, y);
  await game.page.mouse.down();
  for (const way of [60, -60, 60]) await game.page.mouse.move(x + way, y, { steps: 6 });
  await game.page.mouse.up();
}
/** A grown-up and a child of one family, each with a phone. They need no friendship to give each other something. */
async function mumAndKid(mum: Game, anotherPhone: (options?: { age?: 'kid' }) => Promise<Game>): Promise<Game> {
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum, { name: 'Brave Lantern' }));
  return kid;
}

test('a picture and a treat are packed, and the parcel lies on the other phone', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  await mum.do((g) =>
    g.give([
      { type: 'item', id: 'strawberry', qty: 5 },
      { type: 'item', id: 'cinnamon-star', qty: 1 },
    ]),
  );
  const kid = await mumAndKid(mum, anotherPhone);
  const before = await inBag(mum, 'strawberry');

  // only one person is there: nobody has to choose
  await openGifts(mum);
  await expect(at(mum, 'give-picture')).toBeVisible();
  await expect(at(mum, 'next')).toBeDisabled();
  await at(mum, 'emote-hug').click();
  await expect.poll(() => heard(mum), { message: 'every picture has a voice' }).toContain('emote-hug');
  await mum.picture('which-picture', all);
  expect(await belowTheEdge(mum), 'all twelve pictures are seen at once').toEqual([]);
  await at(mum, 'next').click();
  await expect(at(mum, 'send')).toHaveText('Only the picture');
  await at(mum, 'treat-strawberry').click();
  await mum.picture('which-treat', all);
  await expect(at(mum, 'send')).toHaveText('Off it goes!');
  // the way back of the phone leads to the page before, and everything stays in the box
  await mum.do((g) => g.phoneBack());
  await expect(at(mum, 'emote-hug')).toHaveAttribute('aria-checked', 'true');
  await at(mum, 'next').click();
  await expect(at(mum, 'send')).toHaveText('Off it goes!');
  await at(mum, 'send').click();
  await expect(at(mum, 'gift-sent')).toContainText('On its way to Brave Lantern.');
  expect(await inBag(mum, 'strawberry')).toBe(before - 1);
  await mum.picture('on-its-way', all);
  await at(mum, 'lovely').click();
  await mum.at('globe');
  expect(await waiting(kid)).toMatchObject([
    { from: { playerId: await playerOf(mum) }, emote: 'hug', grants: [{ type: 'item', id: 'strawberry', qty: 1 }] },
  ]);

  // one a day for each person: said before anything is packed
  await openGifts(mum);
  await expect(at(mum, 'note')).toContainText('One parcel a day for each person');
  await expect(at(mum, 'next')).toHaveCount(0);
  await mum.picture('enough-for-today', all);
  await mum.do((g) => g.phoneBack());
  await mum.at('globe');
});

test('a parcel is shaken open, and the treat is in the bag', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await mum.do((g) => g.give([{ type: 'item', id: 'strawberry', qty: 1 }]));
  const kid = await mumAndKid(mum, anotherPhone);
  const bag = await inBag(kid, 'strawberry');
  await give(mum, await playerOf(kid), 'hug', 'strawberry');

  await openGifts(kid);
  await expect(kid.text('Shake it!')).toBeVisible();
  await kid.picture('closed', all);
  await shake(kid);
  await expect(kid.text('Once more!')).toBeVisible();
  expect(await inBag(kid, 'strawberry'), 'it is in the bag already, only nobody says so yet').toBe(bag + 1);
  await kid.picture('loose', all);
  await shake(kid);
  await expect(at(kid, 'lovely')).toBeVisible();
  await expect(kid.text('A big hug')).toBeVisible();
  await expect(kid.text(/into\syour\sbag$/)).toBeVisible();
  expect(await heard(kid)).toEqual(expect.arrayContaining(['gift', 'emote-hug']));
  await kid.picture('open', all);
  await at(kid, 'lovely').click();
  // the post is empty, and here is a place to pack one. No word says that somebody should
  await expect(at(kid, 'give-picture')).toBeVisible();
  await expect(at(kid, 'parcel')).toHaveCount(0);
});

test('a closed sheet keeps the loose paper, and a lost connection closes it again', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  const kid = await mumAndKid(mum, anotherPhone);
  await give(mum, await playerOf(kid), 'dance');
  await openGifts(kid);
  await kid.do((g) => g.offline(true));
  await at(kid, 'parcel').click();
  await expect(at(kid, 'trouble')).toContainText('The postman is asleep');
  await kid.picture('no-connection', all);
  await kid.do((g) => g.offline(false));

  // whoever cannot drag touches it twice
  await at(kid, 'parcel').click();
  await expect(kid.text('Once more!')).toBeVisible();
  await kid.page.getByTestId('back').click();
  await kid.at('globe');
  await openGifts(kid);
  await expect(kid.text('Once more!'), 'the server has handed it over, so it has to be seen').toBeVisible();
  // the same after an empty battery. Only the bow is tied again
  await kid.reopen();
  expect(await waiting(kid), 'the server does not tell of it any more').toEqual([]);
  await openGifts(kid);
  await expect(kid.text('Shake it!')).toBeVisible();
  await at(kid, 'parcel').click();
  await expect(kid.text('Once more!')).toBeVisible();
  await at(kid, 'parcel').click();
  await expect(kid.text('Let’s dance!')).toBeVisible();
  // closed without a word: it does not come a second time
  await kid.page.getByTestId('back').click();
  await kid.at('globe');
  await openGifts(kid);
  await expect(at(kid, 'give-picture')).toBeVisible();
});

test('friends of other families: whom, what, and what happens when a friendship ends', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(120_000);
  await mum.open();
  await signUp(mum);
  await openGifts(mum);
  await expect(at(mum, 'to-friends')).toBeVisible();
  await mum.picture('nobody-yet', all);
  await at(mum, 'to-friends').click();
  await mum.at('friends');
  await mum.do((g) => g.nav.reset('globe'));

  const [aunt, dad] = [await anotherPhone(), await anotherPhone()];
  await signUp(aunt);
  await signUp(dad);
  await becomeFriends(mum, aunt);
  await becomeFriends(mum, dad);
  const [me, auntId, dadId] = [await playerOf(mum), await playerOf(aunt), await playerOf(dad)];
  await openGifts(mum);
  await expect(at(mum, 'give-whom')).toBeVisible();
  await expect(at(mum, 'next')).toBeDisabled();
  await at(mum, `whom-${auntId}`).click();
  await mum.picture('for-whom', all);
  expect(await unreachable(front(mum)), 'the box reaches up to the way back, and a touch goes through it').toEqual([]);
  await at(mum, 'next').click();
  await at(mum, 'emote-hi').click();
  await at(mum, 'next').click();
  await at(mum, 'send').click();
  await expect(at(mum, 'gift-sent')).toBeVisible();

  // a friendship ends while its parcel is packed: it never goes to the one who is left without a word
  await at(mum, 'another').click();
  await at(mum, `whom-${dadId}`).click();
  await at(mum, 'next').click();
  await at(mum, 'emote-hi').click();
  await endFriendship(dad, me);
  await expect(at(mum, 'give-whom')).toBeVisible();
  await expect(at(mum, `whom-${dadId}`)).toHaveCount(0);
  await expect(at(mum, `whom-${auntId}`), 'the only one is chosen at once').toHaveAttribute('aria-checked', 'true');
  await expect(at(mum, 'note')).toContainText('One parcel a day for each person');

  // the same, but this phone has not heard of it: then the server says it, and somebody else can be chosen
  await becomeFriends(dad, mum);
  await at(mum, `whom-${dadId}`).click();
  await at(mum, 'next').click();
  await tremble(at(mum, 'next'), 'give-treat');
  await mum.page.waitForTimeout(900);
  await expect(at(mum, 'send'), 'a second touch does not send what nobody has seen').toBeVisible();
  const list = '**/v1/friends';
  await mum.page.route(list, (route) => route.fulfill({ status: 503, json: { error: 'busy', message: 'made up' } }));
  await endFriendship(dad, me);
  await at(mum, 'send').click();
  await expect(at(mum, 'give-whom')).toBeVisible();
  await expect(at(mum, 'note')).toContainText('This parcel cannot go there.');
  await expect(at(mum, 'next')).toBeDisabled();
  await mum.page.unroute(list);
  await becomeFriends(mum, dad);

  // a parcel lies there, and one more behind it. Then a friendship ends: what was on its way is gone, without a word
  await give(aunt, me, 'wow');
  await give(dad, me, 'cheer');
  await mum.do((g) => g.nav.reset('globe'));
  await openGifts(mum);
  await expect(at(mum, 'parcel')).toHaveAccessibleName(/^A parcel from /);
  await mum.picture('two-parcels', all);
  await endFriendship(aunt, me);
  // it may still stand there for a moment. Whoever touches it then finds the next one
  await expect(async () => {
    if (!(await at(mum, 'lovely').isVisible())) await at(mum, 'parcel').click({ timeout: 1000 });
    await expect(at(mum, 'lovely')).toBeVisible({ timeout: 1200 });
  }).toPass();
  await expect(mum.text('Hooray!'), 'only the parcel of the other one opens').toBeVisible();
  await expect(at(mum, 'trouble')).toHaveCount(0);
  await at(mum, 'lovely').click();
  await expect(at(mum, 'give-picture').or(at(mum, 'give-whom'))).toBeVisible();
  await expect(at(mum, `whom-${auntId}`)).toHaveCount(0);
  expect(
    await dad.do(
      (g, id) => g.services.net.call('GET /v1/gifts').then((all) => all.some((one) => one.from.playerId === id)),
      me,
    ),
  ).toBe(false);
});

test('a parcel whose answer was lost is on its way, and nobody hears a no to it', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  const kid = await mumAndKid(mum, anotherPhone);
  await openGifts(mum);
  await at(mum, 'emote-hi').click();
  await at(mum, 'next').click();
  // the server has it, and only the way back is broken
  const post = '**/v1/gifts';
  await mum.page.route(post, async (route) => {
    await route.fetch();
    await route.abort('connectionreset');
  });
  await at(mum, 'send').click();
  await expect(at(mum, 'note')).toContainText('The postman is asleep');
  await mum.page.unroute(post);
  await expect(at(mum, 'send')).toBeEnabled();
  await at(mum, 'send').click();
  await expect(at(mum, 'gift-sent')).toContainText('On its way to Brave Lantern.');
  expect(await waiting(kid)).toHaveLength(1);
  // this one was really the second one of the day
  await at(mum, 'lovely').click();
  await openGifts(mum);
  await expect(at(mum, 'note')).toContainText('One parcel a day for each person');
});

test('big buttons need no shaking, and a voice says what the picture means', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  const kid = await mumAndKid(mum, anotherPhone);
  await give(mum, await playerOf(kid), 'snack');
  const said = await listen(kid);
  const hears = (words: string | RegExp) => expect.poll(async () => (await said()).at(-1)).toMatch(words);
  await kid.reopen();
  await kid.do((g) => g.stores.device.getState().change({ bigButtons: true, readAloud: true, calmMotion: true }));
  await openGifts(kid);
  await hears(/^A parcel from .+\. Shake it!$/);
  await kid.picture('big-buttons', all);
  await at(kid, 'shake').click();
  await expect(kid.text('Once more!')).toBeVisible();
  await hears('Once more!');
  await at(kid, 'shake').click();
  await expect(at(kid, 'lovely')).toBeVisible();
  await hears('Snack time!');

  // the app was closed while the picture was there: it was seen, and here is a place to pack one
  await kid.reopen();
  await openGifts(kid);
  await expect(at(kid, 'give-picture')).toBeVisible();
  await hears('Which picture?');
  await at(kid, 'emote-hug').click();
  await hears('A big hug');
  await at(kid, 'next').click();
  await expect(at(kid, 'give-treat')).toBeVisible();
  await hears(/^There is no treat in your bag/);
  await at(kid, 'send').click();
  await expect(at(kid, 'gift-sent')).toBeVisible();
  await at(kid, 'lovely').click();
  await openGifts(kid);
  await expect(at(kid, 'note')).toBeVisible();
  await hears(/^One parcel a day for each person/);
});

test('the double tap of a screen reader opens a parcel, and the ear knows when one has gone', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  const kid = await mumAndKid(mum, anotherPhone);
  await give(mum, await playerOf(kid), 'cheer');
  await openGifts(kid);
  await doubleTap(at(kid, 'parcel'));
  await expect(news(kid, 'Once more!'), 'whoever cannot see it is told').toBeVisible();
  await doubleTap(at(kid, 'parcel'));
  await expect(kid.text('Hooray!')).toBeVisible();

  // and whoever packs one by ear hears that it has gone, not only where this is
  await at(kid, 'lovely').click();
  await at(kid, 'emote-hi').click();
  await at(kid, 'next').click();
  await kid.do((g) => void g.ears());
  await at(kid, 'send').click();
  const told: string[] = [];
  const last = async () => {
    told.push(...(await kid.do((g) => g.ears())));
    return told.at(-1);
  };
  await expect.poll(last).toBe('> Off it goes!');
});

test('without an account there is one letter for the grown-up', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openGifts(game);
  await expect(at(game, 'guest-letter')).toBeVisible();
  await expect(at(game, 'give')).toHaveCount(0);
  await game.picture('guest', all);
  expect(await belowTheEdge(game)).toEqual([]);
});
