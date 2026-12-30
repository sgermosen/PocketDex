/**
 * The eight soothing games, each of them played by a hand with a gesture, with big buttons and in calm motion. The gallery opens them as the
 * meeting does, and shows afterwards how well it went. A child never sees that number.
 */
import type { MiniGameId, MoodId } from '@game/core';
import { MINI_GAMES, miniGameFor } from '@game/core';
import type { Locator } from '@playwright/test';
import { MODELS } from '../apps/mobile/src/games/models/index.ts';
import { TAPS } from '../apps/mobile/src/games/numbers.ts';
import { roomOf } from '../apps/mobile/src/games/room.ts';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';
import type { Played } from './support/games.ts';
import { holdTime, pass, play, restAThumb, touch } from './support/games.ts';
import { doubleTap, listen } from './support/voice.ts';

const WAYS: Record<Way, { title: string; settings: object; sizes: readonly Size[]; whole: boolean }> = {
  gesture: { title: 'with a gesture', settings: {}, sizes: ['phone', 'small', 'tablet'], whole: true },
  big: { title: 'with big buttons', settings: { bigButtons: true }, sizes: ['phone', 'small'], whole: true },
  // only what can be seen is different, so nobody has to play it to the end
  calm: { title: 'in calm motion', settings: { calmMotion: true }, sizes: ['phone', 'small'], whole: false },
};
type Way = 'gesture' | 'big' | 'calm';
const moods = Object.keys(MINI_GAMES) as MoodId[];
/** In calm motion these are played like with big buttons: nothing flies and nothing closes in. */
const STILL: readonly MiniGameId[] = ['tippy-tap', 'tickle-bubbles'];

async function start(game: Game, mood: MoodId, way: Way = 'gesture'): Promise<Played> {
  await game.do((g, settings) => g.stores.device.getState().change(settings), WAYS[way].settings);
  const id = MINI_GAMES[mood];
  await game.do((g, page) => g.nav.push('gallery', { page }), `games/${id}`);
  const glass = game.page.getByTestId('game-glass');
  for (let i = 0; i < 40 && !(await glass.isVisible()); i++) await pass(game, 0.1);
  await expect(glass).toBeVisible();
  // everything has come in, and nothing has happened yet
  await pass(game, 0.6);
  return {
    spec: miniGameFor(mood, 'classic', 'common'),
    big: way === 'big' || (way === 'calm' && STILL.includes(id)),
  };
}
async function leave(game: Game): Promise<void> {
  await game.do((g) => g.nav.back());
  // the last hearts have to be gone before the next picture
  await pass(game, 2);
}
async function score(game: Game): Promise<number> {
  await pass(game, 1);
  return Number(await game.page.getByTestId('game-score').textContent());
}
const boxOf = async (thing: Locator) => (await thing.first().boundingBox())!;

for (const mood of moods)
  for (const [way, { title, sizes, whole }] of Object.entries(WAYS) as Array<[Way, (typeof WAYS)[Way]]>) {
    const id = MINI_GAMES[mood];
    test(`${id} ${title}`, async ({ game }) => {
      test.setTimeout(120_000 * PATIENCE);
      await game.open({ age: 'kid' });
      await holdTime(game);
      for (const size of sizes) {
        const picture = (moment: string, languages?: Array<'en' | 'es'>) =>
          game.picture([`${id}-${way}-${moment}`, size].filter((part) => part !== 'phone').join('.'), { languages });
        await game.page.setViewportSize(SIZES[size]);
        const played = await start(game, mood, way);
        if (whole) await picture('begins', [size === 'small' ? 'es' : 'en']);
        // the same as on a phone, only larger, and drawing it takes three times as long: one look is enough
        if (size === 'tablet') break;
        const toTheEnd = whole && size === 'phone';
        for await (const moment of play(game, played)) {
          await picture(moment);
          if (moment === 'plays' && !toTheEnd) break;
        }
        await game.page.mouse.up();
        if (toTheEnd) expect(await score(game)).toBeGreaterThanOrEqual(0.8);
        // the others are left in the middle, which has to be possible at any time
        await leave(game);
      }
    });
  }

// one that is tapped, one that is held, one that is swiped
for (const mood of ['jumpy', 'grumpy', 'curious'] as const)
  test(`${MINI_GAMES[mood]} beside a thumb that only holds the phone`, async ({ game }) => {
    test.setTimeout(120_000 * PATIENCE);
    await game.open({ age: 'kid' });
    await holdTime(game);
    const played = await start(game, mood);
    await restAThumb(game);
    for await (const _ of play(game, played));
    expect(await score(game)).toBeGreaterThanOrEqual(0.8);
  });

for (const mood of moods)
  test(`${MINI_GAMES[mood]} with a screen reader, by double taps alone`, async ({ game }) => {
    test.setTimeout(120_000 * PATIENCE);
    await game.open({ age: 'kid' });
    await holdTime(game);
    // a phone knows that a screen reader is on, a browser does not
    const played = await start(game, mood, MODELS[MINI_GAMES[mood]].readerIsBig ? 'big' : 'gesture');
    for await (const _ of play(game, { ...played, reader: true }));
    expect(await score(game)).toBeGreaterThanOrEqual(0.8);
  });

test('with a screen reader the feet hop and the pads go down, as with a finger', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  await start(game, 'jumpy');
  const foot = game.page.getByTestId('paw');
  const stands = await boxOf(foot);
  await doubleTap(game.control('Two feet that want to hop'));
  await pass(game, TAPS.air / 2);
  expect((await boxOf(foot)).y).toBeLessThan(stands.y - stands.height / 3);
  await leave(game);

  for (const [mood, hand] of [
    ['grumpy', 'Hold here to breathe in'],
    ['shy', 'Rest a finger here'],
  ] as const) {
    await start(game, mood);
    const pad = game.page.getByTestId('pad');
    const { width } = await boxOf(pad);
    const afterATap = async (): Promise<number> => {
      await doubleTap(game.control(hand));
      await pass(game, 0.5);
      return (await boxOf(pad)).width / width;
    };
    expect(await afterATap(), `${MINI_GAMES[mood]}, down`).toBeLessThan(0.97);
    expect(await afterATap(), `${MINI_GAMES[mood]}, up again`).toBeGreaterThan(0.99);
    await leave(game);
  }
});

test('a finger that never lifts pops what laughs and spares the bubble with a cold', async ({ game }) => {
  test.setTimeout(120_000 * PATIENCE);
  await game.open({ age: 'kid' });
  await holdTime(game);
  await start(game, 'silly', 'big');
  const { mouse } = game.page;
  const glass = game.page.getByTestId('game-glass');
  const { x, y } = (await glass.boundingBox())!;
  await mouse.move(x + 4, y + 4);
  await mouse.down();
  while (await glass.isVisible()) {
    for (const bubble of await game.page.getByTestId(/^bubble/).all()) {
      const box = await bubble.boundingBox({ timeout: 500 }).catch(() => null);
      if (box) for (const share of [0.2, 0.5, 0.8]) await mouse.move(box.x + box.width * share, box.y + box.height / 2);
    }
    await pass(game, 0.2);
  }
  await mouse.up();
  expect(await score(game)).toBeGreaterThanOrEqual(0.8);
});

/** How brightly each lantern shines. */
const lights = (game: Game): Promise<number[]> =>
  game.page
    .getByTestId('lantern-light')
    .evaluateAll((all) => all.map((light) => Number(getComputedStyle(light).opacity)));

test('a lantern that is lit shines on when somebody touches it once more', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  for await (const moment of play(game, await start(game, 'scared'))) {
    if (moment !== 'plays') continue;
    const lit = (await lights(game)).indexOf(1);
    await touch(game, game.control(/ lantern$/).nth(lit));
    await pass(game, 1);
    expect((await lights(game))[lit]).toBe(1);
    await game.picture('a-lantern-once-more');
    break;
  }
});

/** A flash is a light that has become brighter by a tenth at least and then darker again. Here it counts at its brightest moment. */
function flashes(light: readonly number[]): number[] {
  const all: number[] = [];
  let rises = false;
  let turn = 0;
  for (const [i, now] of light.entries()) {
    if (rises ? now >= light[turn]! : now <= light[turn]!) turn = i;
    if (Math.abs(now - light[turn]!) < 0.1) continue;
    if (rises) all.push(turn);
    rises = !rises;
    turn = i;
  }
  return all;
}

test('no hand is wild enough to see more than three flashes in one second', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const lanterns = game.control(/ lantern$/);
  for await (const moment of play(game, await start(game, 'scared'))) {
    if (moment !== 'plays') continue;
    const lit = (await lights(game)).indexOf(1);
    await touch(game, lanterns.nth(lit));
    // now the right one blinks, so all others that are dark are wrong
    await pass(game, 0.45);
    const wrong = (await lights(game)).flatMap((light, i) => (light < 0.1 ? [i] : []));
    expect(wrong.length).toBeGreaterThan(0);
    const step = 0.08;
    for (const taps of [[lit], wrong, [lit, ...wrong]]) {
      await pass(game, 1.2);
      const seen: number[][] = [];
      // six touches a second, for two and a half seconds
      for (let i = 0; i < 32; i++) {
        if (i % 2 === 0) await touch(game, lanterns.nth(taps[(i / 2) % taps.length]!));
        await pass(game, step);
        seen.push(await lights(game));
      }
      const all = seen[0]!
        .flatMap((_, lantern) => flashes(seen.map((moment) => moment[lantern]!)))
        .sort((a, b) => a - b);
      // the right one alone makes two of them
      expect(all.length, `${taps}: ${all}`).toBeGreaterThan(3);
      for (const first of all)
        expect(
          all.filter((at) => at >= first && (at - first) * step < 1).length,
          `${taps}: ${all}`,
        ).toBeLessThanOrEqual(3);
    }
    break;
  }
});

test('a child who only looks is not hurried, and the game goes away by itself', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const { spec } = await start(game, 'gloomy');
  await pass(game, spec.seconds);
  await expect(game.page.getByTestId('game-glass')).toBeVisible();
  await pass(game, 5);
  await expect(game.page.getByTestId('game-glass')).toHaveCount(0);
  expect(await score(game)).toBe(0);
});

test('whoever has had enough can stop after a while, and keeps what was reached', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const played = await start(game, 'gloomy');
  const enough = game.page.getByTestId('game-enough');
  await expect(enough).toHaveCount(0);
  for await (const _ of play(game, played)) break;
  await game.page.mouse.up();
  await pass(game, 5);
  await game.picture('enough');
  await game.page.setViewportSize(SIZES.small);
  // the friend walks over to its new place
  await pass(game, 1);
  await game.picture('enough.small');
  await enough.click();
  const reached = await score(game);
  expect(reached).toBeGreaterThan(0.2);
  expect(reached).toBeLessThan(0.9);
});

test('with the largest letters the way out lies beside Wick, and the shy one peeks out below his words', async ({
  game,
}) => {
  await game.open({ age: 'kid', size: 'small', letters: 2 });
  await holdTime(game);
  await start(game, 'grumpy');
  await pass(game, 8);
  const enough = await boxOf(game.page.getByTestId('game-enough'));
  const face = await boxOf(game.page.getByRole('img', { name: 'Wick' }));
  const words = await boxOf(game.text(/let go as it shrinks/));
  expect(enough.x).toBeGreaterThanOrEqual(face.x + face.width);
  expect(enough.y + enough.height).toBeLessThanOrEqual(words.y);
  await game.picture('enough-in-large-letters');
  await leave(game);

  await start(game, 'shy');
  const still = await boxOf(game.text(/be very still/));
  const eyes = await boxOf(game.page.getByTestId('shy-eyes'));
  // they are a little more than half as high as the square that they are drawn in, and the paper goes on below the words
  expect(eyes.y + eyes.height * 0.22).toBeGreaterThan(still.y + still.height + 16);
  await game.picture('shy-eyes-in-large-letters');
});

test('however large the letters are, what Wick says ends where the games expect it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  // no other game has longer lines
  await start(game, 'grumpy');
  await pass(game, 8);
  const lowest = async (thing: Locator) => {
    const { y, height } = await boxOf(thing);
    return y + height;
  };
  for (const [width, height, letters] of [
    [320, 568, 1],
    // the largest letters that still leave his words beside his face, as an iPhone has them
    [320, 568, 1.118],
    [390, 844, 1.353],
    // and from here on they stand below it
    [320, 568, 1.15],
    [320, 568, 1.3],
    [360, 640, 1.3],
    [360, 640, 1.5],
    [390, 844, 1.5],
    [390, 844, 2],
  ] as const) {
    await game.page.setViewportSize({ width, height });
    await game.do((g, times) => g.letters(times), letters);
    const { head } = roomOf({
      origin: { x: 0, y: 0 },
      width,
      height,
      window: { width, height, above: 0, below: 0 },
      letters,
    });
    for (const [locale, words] of [
      ['en', /let go as it shrinks/],
      ['es', /Se encoge/],
    ] as const) {
      await game.do((g, now) => g.stores.device.getState().change({ locale: now }), locale);
      await pass(game, 0.2);
      const ends = [await lowest(game.text(words)), await lowest(game.page.getByTestId('game-enough'))];
      expect(Math.max(...ends), `${width} points, letters of ${letters}, ${locale}`).toBeLessThanOrEqual(head.bottom);
    }
  }
});

test('a child who rocks wildly hears every sentence of Wick to its end', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'kid' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await holdTime(game);
  await start(game, 'sleepy');
  const { x, y, width, height } = (await game.page.getByTestId('game-glass').boundingBox())!;
  const { mouse } = game.page;
  await mouse.move(x + width * 0.3, y + height * 0.8);
  await mouse.down();
  for (let turn = 1; turn <= 40; turn++) {
    await mouse.move(x + width * (turn % 2 ? 0.7 : 0.3), y + height * 0.8, { steps: 3 });
    await pass(game, 0.25);
  }
  await mouse.up();
  const heard = (await spoken()).filter((one) => one !== null).map((one) => one.replaceAll('\u00a0', ' '));
  expect(heard).toEqual(['Rock the moon, very slowly.', 'Slowly... very slowly...', 'Rock the moon, very slowly.']);
});

test('the statue hides in its Mist, also on a phone that does not tell how large it is', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  // an Android phone loses this when an animation moves something in the same moment
  await game.page.evaluate(() => {
    ResizeObserver.prototype.observe = () => undefined;
  });
  await start(game, 'shy');
  // the Mist that lies around every friend, and the one it hides in
  await expect(game.page.locator('canvas')).toHaveCount(2);
});

test('the clock of the phone can be read on the pale Mist, and in the evening behind it', async ({ game }) => {
  const dark = async (): Promise<boolean> => (await game.state()).lightEdge;
  await game.open({ age: 'kid' });
  await holdTime(game);
  expect(await dark(), 'white letters below the evening sky of this globe').toBe(false);
  await start(game, 'shy');
  expect(await dark(), 'dark letters on the Mist').toBe(true);
  // a hand rests quite still: it dares to look out, and what is left of the Mist lies low
  const { mouse } = game.page;
  const { x, y, width, height } = await boxOf(game.page.getByTestId('pad'));
  await mouse.move(x + width / 2, y + height / 2);
  await mouse.down();
  await pass(game, 0.5);
  expect(await dark(), 'the evening is back').toBe(false);
  await mouse.up();
  await pass(game, 0.3);
  expect(await dark(), 'the hand went away, and so does the shy one').toBe(true);
  await leave(game);
  expect(await dark()).toBe(false);
});

test('a game waits while something else lies over it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await holdTime(game);
  const played = await start(game, 'scared');
  await game.do((g) => g.nav.push('gallery', { page: 'type' }));
  // long enough to show the whole row to nobody
  await pass(game, 6);
  await expect(game.page.getByTestId('game-glass')).toBeHidden();
  await game.do((g) => g.nav.back());
  for await (const _ of play(game, played));
  expect(await score(game)).toBeGreaterThanOrEqual(0.8);
});
