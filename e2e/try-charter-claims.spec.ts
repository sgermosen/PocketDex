/** Scratch: every sentence of docs/ENGAGEMENT.md, asked of the running game. */
import { DAY } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { turnCard } from './support/campfire.ts';
import { goToStage, makeFriends, notesAreGone } from './support/journey.ts';

const MINUTE = 60_000;
const BOTH = ['Big thumb', 'Little thumb'];
const part = (game: Game, id: string | RegExp) => game.page.getByTestId(id).filter({ visible: true });
/** What somebody can read now. */
const words = (game: Game): Promise<string> =>
  // biome-ignore lint/performance/useDomNodeTextContent: only what somebody could read
  game.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
const tell = async (game: Game, title: string): Promise<void> => console.log(`¶ ${title}: ${await words(game)}`);
const passes = (game: Game, minutes: number) => game.do((g, ms) => g.passTime(ms), minutes * MINUTE);
const kept = async (game: Game) => {
  const { player } = await game.state();
  const { wallet, bag, light, xp, level, seedBox, pots, trail, stats, creatures, album, realms, quests, day } = player;
  return { wallet, bag, light, xp, level, seedBox, pots, trail, stats, creatures, album, realms, quests, day };
};
const daysLater = (game: Game, days: number): Promise<void> =>
  game.do((g, ms) => g.setTime(new Date(g.now() + ms + g.services.clock.tz() * 60_000).toISOString()), days * DAY);
const diary = (game: Game) => game.do((g) => ({ notes: g.diary().notes, shared: g.diary().shared }));

test('a day of three walks', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', at: '2026-05-30T10:00' });
  await makeFriends(game, ['snoozle']);
  await notesAreGone(game);
  await game.do((g) => g.run({ type: 'flag', key: 'tip:map', value: 1 }));
  const setOut = async () => {
    await game.tap('Start our walk');
    await game.at('handshake');
    await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
    await game.hold(BOTH, () => game.at('globe'));
  };
  await setOut();
  await game.do((g) => g.walk(200, 45));
  await passes(game, 21);
  await expect(game.text(/The sun is getting low/)).toBeVisible();
  await tell(game, 'walk 1, dusk');
  await passes(game, 5);
  await expect(part(game, 'more-daylight')).toBeVisible();
  await tell(game, 'walk 1, sunset');
  await game.picture('walk-1-sunset', { also: ['small', 'tablet'] });
  // the phone asks for a grown-up
  await game.do((g) => g.grownUp('ask'));
  await part(game, 'more-daylight').click();
  await game.page.waitForTimeout(800);
  await tell(game, 'who may give more time');
  await game.picture('walk-1-asks-for-a-grown-up', { also: ['small'] });
  await game.do((g) => g.grownUp('yes'));
  await game.page.keyboard.press('Escape');
  await game.do((g) => void g.phoneBack());
  await game.page.waitForTimeout(500);
  if (await part(game, 'more-daylight').count()) await part(game, 'more-daylight').click();
  await game.page.waitForTimeout(800);
  console.log('¶ outing after the grown-up:', JSON.stringify((await game.state()).player.outing));
  await passes(game, 16);
  await tell(game, 'walk 1, second sunset');
  await expect(part(game, 'more-daylight')).toHaveCount(0);
  await game.picture('walk-1-second-sunset', { languages: ['en'] });
  await part(game, 'sunset-campfire').click();
  await expect(part(game, 'campfire-home')).toBeVisible();
  await tell(game, 'walk 1, campfire');
  await part(game, 'campfire-home').click();
  await expect(part(game, 'good-night')).toBeVisible();
  await tell(game, 'walk 1, good night');
  await part(game, 'good-night').click();
  await game.at('globe');
  await game.settled();
  await tell(game, 'at home after walk 1');
  await game.picture('at-home-after-walk-1', { also: ['small'] });
  // the letter for the grown-up lies there once
  await game.do((g) => g.run({ type: 'flag', key: 'seen:envelope', value: 1 }));

  await setOut();
  await game.do((g) => g.walk(200, 45));
  await passes(game, 21);
  await tell(game, 'walk 2 after 21 minutes, 62 minutes of the day');
  await game.picture('walk-2-full-day', { also: ['small'] });
  await part(game, 'sunset-campfire').click();
  await part(game, 'campfire-home').click();
  await part(game, 'good-night').click();
  await game.at('globe');
  await game.settled();
  await tell(game, 'at home after a full day');
  await game.picture('full-day', { also: ['small', 'tablet'] });
  await part(game, 'to-garden').click();
  await game.at('garden');
  await tell(game, 'the garden after a full day');
  await daysLater(game, 1);
  await game.do((g) => g.nav.reset('globe'));
  await tell(game, 'the next day');
  console.log('¶ notes of the phone:', JSON.stringify(await diary(game)));
});

test('quiet hours in the middle of a walk', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-30T19:50' });
  await game.do((g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    return g.move('steps');
  });
  await game.do((g) => g.walk(200, 45));
  await passes(game, 11);
  await tell(game, 'eight o’clock comes on the way');
  await game.picture('quiet-hours-on-the-way', { also: ['small'] });
  await part(game, 'sunset-campfire').click();
  await expect(part(game, 'campfire-home')).toBeVisible();
  await tell(game, 'campfire at eight');
  await part(game, 'campfire-home').click();
  await part(game, 'good-night').click();
  await game.at('globe');
  await tell(game, 'the globe at eight');
  await game.picture('globe-at-eight', { also: ['small'] });
});

test('thirty days away', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', at: '2026-05-20T10:00' });
  const [first] = await makeFriends(game, ['snoozle', 'fortling', 'plumpo']);
  await goToStage(game, 'ch-03');
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.give([
      { type: 'item', id: 'wind-chime', qty: 1 },
      { type: 'item', id: 'strawberry', qty: 3 },
      { type: 'item', id: 'cloud-ride', qty: 1 },
      { type: 'item', id: 'seed-small', qty: 2 },
    ]);
    g.run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(420, 45);
    g.befriend('flaplet');
    g.run({ type: 'outing.end' });
  });
  await notesAreGone(game);
  const before = await kept(game);
  await daysLater(game, 30);
  await game.reopen();
  await game.at('globe');
  await game.settled();
  await tell(game, `globe, ${(await game.state()).time}`);
  await game.picture('away-globe', { also: ['small'] });
  const after = await kept(game);
  for (const key of Object.keys(before) as Array<keyof typeof before>) {
    const [was, is] = [JSON.stringify(before[key]), JSON.stringify(after[key])];
    console.log(`¶ ${key}: ${was === is ? 'the same' : `${was.slice(0, 700)} -> ${is.slice(0, 700)}`}`);
  }
  for (const place of ['garden', 'album', 'saga', 'family'] as const) {
    await game.do((g, to) => g.nav.reset(to), place);
    await game.at(place);
    await game.settled();
    await tell(game, place);
    await game.picture(`away-${place}`);
  }
  for (const place of ['quests', 'bag', 'shop'] as const) {
    await game.do((g, to) => g.nav.push(to), place);
    await game.at(place);
    await game.settled();
    await tell(game, place);
    await game.picture(`away-${place}`, { languages: ['en'] });
    await game.do((g) => g.nav.back());
  }
  await game.do((g, uid) => g.nav.push('creature', { uid }), first!);
  await game.settled();
  await tell(game, 'a friend after thirty days');
  await game.picture('away-friend', { languages: ['en'] });
  console.log('¶ notes of the phone:', JSON.stringify(await diary(game)));
});

test('seven mornings', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', at: '2026-05-25T08:00' });
  await makeFriends(game, ['snoozle']);
  await notesAreGone(game);
  const before = await kept(game);
  for (let day = 1; day <= 7; day++) {
    await daysLater(game, 1);
    await game.reopen();
    await game.at('globe');
    await game.settled();
    await tell(game, `morning ${day}, ${(await game.state()).time}`);
  }
  const after = await kept(game);
  for (const key of Object.keys(before) as Array<keyof typeof before>) {
    const [was, is] = [JSON.stringify(before[key]), JSON.stringify(after[key])];
    console.log(`¶ ${key}: ${was === is ? 'the same' : `${was.slice(0, 900)} -> ${is.slice(0, 900)}`}`);
  }
});

test('the campfire of somebody who comes the next day', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['snoozle']);
  await notesAreGone(game);
  for (let walk = 1; walk <= 2; walk++) {
    await game.do(async (g) => {
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      await g.walk(320, 45);
      g.befriend('flaplet');
      g.nav.push('campfire');
    });
    await expect(part(game, 'campfire-home')).toBeVisible();
    await game.page.waitForTimeout(2_000);
    await tell(game, `walk ${walk}, card 1`);
    await game.picture(`fire-${walk}-1`, { also: ['small'] });
    for (let card = 2; card <= 5; card++) {
      if (!(await part(game, 'card-next').isEnabled().catch(() => false))) break;
      await turnCard(game).catch(() => undefined);
      await tell(game, `walk ${walk}, card ${card}`);
      await game.picture(`fire-${walk}-${card}`, { also: ['small'] });
    }
    await part(game, 'campfire-home').click();
    await part(game, 'good-night').click();
    await game.at('globe');
    await daysLater(game, 1);
  }
});
