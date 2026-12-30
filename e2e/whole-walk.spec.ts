/**
 * One afternoon from the first touch to "Good night, phone", as families live it. Everything is done with fingers: only feet and time come from
 * outside. How it is done stands in support/whole-walk.ts, and what is true at the end of every walk as well.
 */
import { lowWindows } from './support/friendly.ts';
import { expect, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';
import {
  afterAllNotes,
  become,
  belongings,
  choose,
  collectAPresent,
  comfortTheFirst,
  encounterOf,
  everythingInReach,
  everythingIsTold,
  giveACharm,
  hearTheAnswer,
  hearTheStory,
  lookBack,
  meet,
  nameTheFeeling,
  noCountdown,
  openAWell,
  part,
  playerOf,
  remember,
  sayHello,
  tellTheDay,
  tieTheRibbon,
  toTheFire,
  toTheHandshake,
  turnTheFirstPage,
  twoThumbs,
  untilSunset,
  wake,
  walkToSomebody,
} from './support/whole-walk.ts';

const english = { languages: ['en'] as Array<'en' | 'es'> };

test('the first afternoon of a little one', async ({ game }) => {
  test.slow();
  const memory = await remember(game);
  const picture = (name: string) => game.picture(`first-${name}`, english);
  await game.open({ as: 'new' });
  await wake(game);
  await picture('01-who-plays');
  await become(game, 'little');
  await hearTheStory(game);
  await picture('02-friends');
  await choose(game, 'plumpo');
  await comfortTheFirst(game, 'plumpo');
  await picture('03-first-page');
  await turnTheFirstPage(game);
  await picture('04-door');
  await toTheHandshake(game);
  await picture('05-handshake');
  await twoThumbs(game);
  await picture('06-globe');
  await game.do((g) => g.walk(80, 45));
  await walkToSomebody(game);
  await picture('07-somebody');
  const { who, slipped, news } = await meet(game, {
    plays: true,
    talks: true,
    look: async (phase) => {
      if (phase === 'soothe' || phase === 'ribbon' || phase === 'card') await picture(`08-${phase}`);
    },
  });
  expect(slipped, 'whoever comes to a small child with the right charm stays').toBe(false);
  await everythingIsTold(memory, news);
  await picture('09-globe-again');
  await noCountdown(game);
  await openAWell(game);
  await picture('10-well');
  await collectAPresent(game);
  await picture('11-after-the-board');
  await untilSunset(game);
  await noCountdown(game);
  await picture('12-sunset');
  await toTheFire(game);
  const day = await tellTheDay(game, {
    look: (card) => picture(`13-campfire-${card}`),
  });
  expect(day.cards).toBe(day.story ? 5 : 4);
  await picture('14-asleep');
  const { outing, album, trail } = await playerOf(game);
  expect(outing).toBeNull();
  expect(trail.outings).toBe(1);
  expect(Object.keys(album)).toEqual(expect.arrayContaining(['plumpo', who]));

  await game.do((g) => g.setTime('20:30'));
  await expect(part(game, 'to-garden')).toBeVisible();
  await expect(part(game, 'start-walk')).toHaveCount(0);
  await picture('15-half-past-eight');
  await lookBack(game, memory, { friends: 2, pages: new Set(['plumpo', who]).size });
});

test('calm, with big buttons, for the left hand and in large letters', async ({ game }) => {
  test.slow();
  const memory = await remember(game);
  await game.open({ age: 'kid', size: 'small', letters: 1.3 });
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true, bigButtons: true, leftHanded: true }));
  const look = async (name: string) => {
    // a note goes by itself, and as long as it is there it lies over something
    await afterAllNotes(game);
    await everythingInReach(game);
    if ((await game.state()).screen === 'globe') expect(await lowWindows(part(game, 'screen-globe'))).toEqual([]);
    await game.picture(`calm-${name}`);
    expect(await unlikeOnAPhone(game.page), name).toEqual([]);
  };
  await look('01-asleep');
  await toTheHandshake(game);
  await look('02-handshake');
  await twoThumbs(game);
  await look('03-globe');
  await walkToSomebody(game);
  await look('04-somebody');
  const { who, news } = await meet(game, {
    ribbon: 'held',
    talks: true,
    look: async (phase) => {
      if (phase === 'soothe' || phase === 'ribbon' || phase === 'card') await look(`05-${phase}`);
    },
  });
  await everythingIsTold(memory, news);
  await look('06-globe-again');
  await noCountdown(game);
  await openAWell(game);
  await look('07-well');
  await collectAPresent(game);
  await untilSunset(game);
  await noCountdown(game);
  await look('08-sunset');
  await toTheFire(game);
  await tellTheDay(game, { look: (card) => look(`09-campfire-${card}`) });
  await look('10-asleep');
  expect((await playerOf(game)).album[who]).toMatchObject({ purified: 1, talked: true });
  await lookBack(game, memory, { friends: 1 });
});

test('the phone is closed all the time', async ({ game }) => {
  test.slow();
  const memory = await remember(game);
  /** Nothing is lost, and nothing comes twice. */
  const close = async (when: string) => {
    const before = await belongings(game);
    await memory.reopen();
    expect(await belongings(game), `closed ${when}`).toEqual(before);
  };
  await game.open({ as: 'new' });
  await wake(game);
  await become(game, 'kid');
  await expect(part(game, 'beat-4')).toBeVisible();
  await close('when the keeper was ready');
  await game.at('welcome');
  await expect(part(game, 'beat-4')).toBeVisible();

  await hearTheStory(game);
  await choose(game, 'snoozle');
  await comfortTheFirst(game, 'snoozle');
  await turnTheFirstPage(game);
  await twoThumbs(game);
  await close('after the handshake');
  await game.at('globe');
  await expect(part(game, 'metres')).toBeVisible();

  await walkToSomebody(game);
  const who = await sayHello(game);
  const paid = (await playerOf(game)).light.current;
  await expect(part(game, 'feeling-question')).toBeVisible();
  await close('while the feeling was asked for');
  await game.at('encounter');
  await nameTheFeeling(game, who);
  await expect(part(game, 'charm-table')).toBeVisible();
  await close('in front of the charms');
  await game.at('encounter');
  await expect(part(game, 'charm-table')).toBeVisible();
  await part(game, /^charm-(?!table$)/)
    .first()
    .click();
  await expect(part(game, 'game-glass')).toBeVisible();
  await close('in the middle of a game');
  await game.at('encounter');
  await giveACharm(game, who);
  await expect(part(game, 'answer-soft')).toBeVisible();
  await close('while Wick was telling what it did');
  await game.at('encounter');
  while ((await encounterOf(game))?.phase === 'soothe') {
    await giveACharm(game, who);
    await hearTheAnswer(game);
  }
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await close('in front of the ribbon');
  await game.at('encounter');
  await tieTheRibbon(game, who);
  // the Mist has burst, and nobody has read its name yet
  await expect.poll(() => game.do((g) => g.diary().sounds)).toContain('true-colours');
  await close('in the best second of the game');
  await game.at('globe');
  const { album, light } = await playerOf(game);
  expect(album[who]).toMatchObject({ purified: who === 'snoozle' ? 2 : 1 });
  expect(light.current, 'one hello is paid once').toBe(paid);

  await untilSunset(game);
  await close('at sunset');
  await game.at('globe');
  await expect(part(game, 'sunset-campfire')).toBeVisible();
  await toTheFire(game);
  await close('at the campfire');
  await game.at('globe');
  await expect(part(game, 'start-walk')).toBeVisible();
  const { outing, trail } = await playerOf(game);
  expect(outing).toBeNull();
  expect(trail.outings, 'one walk has one campfire').toBe(1);
  // the second one has its page in the album, but the phone was closed before it could be told
  await lookBack(game, memory, { friends: 2, pages: 1 });
});
