/** What a family hears on the way: its own steps, and one sound of the world around. The browser itself is asked what it plays. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const MINUTE = 60_000;

declare global {
  /** Everything that this page has ever started to play. The players of the app do not lie in the page. */
  var players: Set<HTMLMediaElement>;
}
/** Before the page is opened: from then on the browser remembers its players. */
async function listen(game: Game): Promise<void> {
  await game.page.addInitScript(() => {
    globalThis.players = new Set();
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () {
      players.add(this);
      return play.call(this);
    };
  });
}
/** What sounds in this moment. */
const playing = (game: Game): Promise<Array<{ id: string; volume: number; seconds: number }>> =>
  game.page.evaluate(() =>
    [...players]
      .filter(({ paused }) => !paused)
      .map(({ src, volume, currentTime }) => ({
        id: /([a-z-]+)\.[^/]*$/.exec(src)?.[1] ?? src,
        volume,
        seconds: currentTime,
      })),
  );
const weather = async (game: Game) => (await playing(game)).filter(({ id }) => id.startsWith('weather-'));
const heard = async (game: Game): Promise<string[]> => (await weather(game)).map(({ id }) => id);
const steps = (game: Game): Promise<number> => game.do((g) => g.diary().steps.length);

async function outside(game: Game): Promise<void> {
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
  await expect.poll(async () => (await game.state()).world.sensors).toBe('ok');
}
/** A finger on something that answers and opens no page. */
async function firstTouch(game: Game): Promise<void> {
  await game.do((g) => g.well());
  await game.tap('Open the well');
  await expect(game.text('Look what came up!')).toBeVisible();
}

test('opened again in the middle of a walk it waits for the first touch, and then the birds come in softly', async ({
  game,
}) => {
  await listen(game);
  await game.open({ age: 'kid' });
  await outside(game);
  await game.reopen();
  await game.at('globe');
  await expect.poll(() => game.do((g) => g.diary().loops.at(-1))).toEqual(['weather-birds']);
  await game.settled(2_500);
  expect(await weather(game), 'no browser and no phone may begin by itself').toEqual([]);

  await firstTouch(game);
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);
  const [first] = await weather(game);
  await expect.poll(async () => (await weather(game))[0]!.seconds).toBeGreaterThan(first!.seconds + 0.5);
  const [later] = await weather(game);
  expect(first!.volume).toBeLessThan(later!.volume);
  expect(later!.volume).toBeLessThan(0.6);
});

test('birds by day, rain while it rains, wind at the edge, crickets in the evening, and never two at once', async ({
  game,
}) => {
  await listen(game);
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g) => g.weather('rain'));
  await expect.poll(() => heard(game)).toEqual(['weather-rain']);
  await game.do((g) => g.weather(null));
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  // whoever walks by steps turns round 45 metres before the glass
  const { radiusM } = (await game.state()).world.map!;
  await game.do((g, metres) => g.walk(metres, 0), radiusM - 45);
  await expect.poll(() => heard(game)).toEqual(['weather-wind']);
  await game.do((g) => g.walk(200, 180));
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g, ms) => g.passTime(ms), 10 * MINUTE);
  await expect.poll(() => heard(game)).toEqual(['weather-crickets']);

  const { loops } = await game.do((g) => g.diary());
  expect(loops.filter((together) => together.length > 1)).toEqual([]);
});

test('no sound of the way behind another page, in a meeting, or while the app is put away', async ({ game }) => {
  await listen(game);
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g) => g.nav.push('bag'));
  await expect.poll(() => heard(game)).toEqual([]);
  const before = await steps(game);
  await game.do((g) => g.walk(6, 90, { live: true }));
  expect(await steps(game), 'nobody sees the keeper walk').toBe(before);
  await game.do((g) => g.nav.back());
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  const look = (state: 'hidden' | 'visible') =>
    game.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: now });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await look('hidden');
  expect(await weather(game)).toEqual([]);
  await look('visible');
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g) => g.call('snoozle'));
  await game.page.getByTestId('say-hello').click();
  await game.at('encounter');
  await expect.poll(() => heard(game)).toEqual([]);
  expect(
    await game.do((g) =>
      g
        .diary()
        .loops.at(-1)!
        .filter((id) => id.startsWith('weather-')),
    ),
  ).toEqual([]);
});

test('one step for each foot, none for somebody who stands, and silence when the sounds are off', async ({ game }) => {
  await listen(game);
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  const before = await steps(game);
  await game.do((g) => g.walk(10, 90, { live: true }));
  const walked = (await steps(game)) - before;
  // eight seconds, and a foot comes down every 0.36 seconds
  expect(walked).toBeGreaterThan(8);
  expect(walked).toBeLessThan(26);
  expect(new Set(await game.do((g) => g.diary().steps))).toEqual(new Set(['footstep-grass']));

  await game.page.waitForTimeout(1_500);
  const stood = await steps(game);
  await game.page.waitForTimeout(2_000);
  expect(await steps(game), 'whoever stands makes no steps').toBe(stood);

  await game.do((g) => g.stores.device.getState().change({ music: 0, sounds: 0 }));
  await expect.poll(() => playing(game)).toEqual([]);
  const way = game.do((g) => g.walk(6, 90, { live: true }));
  for (let i = 0; i < 8; i++) {
    expect(await playing(game)).toEqual([]);
    await game.page.waitForTimeout(400);
  }
  await way;
  expect(await playing(game)).toEqual([]);
});

test('in the 3D picture the steps come from the feet of the keeper', async ({ game }) => {
  test.setTimeout(240_000);
  await listen(game);
  await game.open({ age: 'kid', stage: true });
  await outside(game);
  await firstTouch(game);
  await game.everythingOnStage();
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);
  const before = await steps(game);
  await game.do((g) => g.walk(12, 90, { live: true }));
  await expect.poll(() => steps(game)).toBeGreaterThan(before + 1);
  await game.everythingOnStage({ longer: 3 });
  const stood = await steps(game);
  await game.everythingOnStage({ longer: 2 });
  expect(await steps(game)).toBe(stood);
});
