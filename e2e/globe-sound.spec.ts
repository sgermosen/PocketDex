/** What a family hears on the way: its own steps, and one sound of the world around. The browser itself is asked what it plays. */
import type { Game } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';

const MINUTE = 60_000;

declare global {
  /** Everything that this page has ever started to play, and how loud it began. The players of the app do not lie in the page. */
  var players: Map<HTMLMediaElement, number>;
}
/** Before the page is opened: from then on the browser remembers its players. */
async function listen(game: Game): Promise<void> {
  await game.page.addInitScript(() => {
    globalThis.players = new Map();
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () {
      players.set(this, this.volume);
      return play.call(this);
    };
  });
}
interface Playing {
  id: string;
  /** It runs, and nobody can hear it. */
  muted: boolean;
  /** Volume of the first moment, and of this one. */
  began: number;
  volume: number;
  seconds: number;
}
const playing = (game: Game): Promise<Playing[]> =>
  game.page.evaluate(() =>
    [...players]
      .filter(([{ paused }]) => !paused)
      .map(([{ src, volume, currentTime, muted }, began]) => ({
        id: /([a-z-]+)\.[^/]*$/.exec(src)?.[1] ?? src,
        muted,
        began,
        volume,
        seconds: currentTime,
      })),
  );
const weather = async (game: Game): Promise<Playing[]> =>
  (await playing(game)).filter(({ id }) => id.startsWith('weather-'));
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
/** As slowly as in reality: a real second for every second. */
const stroll = (game: Game, metres: number): Promise<void> => game.do((g, m) => g.walk(m, 90, { live: true }), metres);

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
  expect(await playing(game), 'no phone and no browser may begin by itself').toEqual([]);

  await firstTouch(game);
  await expect.poll(async () => (await weather(game))[0]?.volume).toBeGreaterThan(0);
  const [birds, ...others] = await weather(game);
  expect(others).toEqual([]);
  expect(birds, 'never with its whole voice').toMatchObject({ id: 'weather-birds', began: 0 });
  await expect.poll(async () => (await weather(game))[0]?.seconds, 'it is really played').toBeGreaterThan(1);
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

test('nothing of the way is heard behind another page, on a bicycle, while the app is put away, and in a meeting', async ({
  game,
}) => {
  await listen(game);
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g) => g.nav.push('bag'));
  await expect.poll(() => heard(game)).toEqual([]);
  const before = await steps(game);
  await stroll(game, 6);
  expect(await steps(game), 'nobody sees the keeper walk').toBe(before);
  await game.do((g) => g.nav.back());
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g) => g.walk(200, 90, { speed: 9 }));
  await expect(game.text(/Never play while riding or driving/)).toBeVisible();
  await expect.poll(() => heard(game)).toEqual([]);
  await game.do((g) => g.walk(30, 90));
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  const look = (state: 'hidden' | 'visible') =>
    game.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: now });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await look('hidden');
  expect(await playing(game)).toEqual([]);
  await look('visible');
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);

  await game.do((g) => g.call('snoozle'));
  await game.page.getByTestId('say-hello').click();
  await game.at('encounter');
  await expect.poll(() => heard(game)).toEqual([]);
  expect((await game.do((g) => g.diary().loops.at(-1)))!.filter((id) => id.startsWith('weather-'))).toEqual([]);
});

test('a step for every foot, none for somebody who stands, and silence when the sounds are off', async ({ game }) => {
  await listen(game);
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  await game.page.waitForTimeout(1_000);
  expect(await steps(game), 'nobody has walked yet').toBe(0);
  await stroll(game, 10);
  // eight seconds, and a foot comes down every 0.36 seconds
  const walked = await steps(game);
  expect(walked).toBeGreaterThan(6);
  expect(walked).toBeLessThan(26);
  expect(new Set(await game.do((g) => g.diary().steps))).toEqual(new Set(['footstep-grass']));
  await game.page.waitForTimeout(1_500);
  const stood = await steps(game);
  await game.page.waitForTimeout(2_000);
  expect(await steps(game), 'whoever stands makes no steps').toBe(stood);

  await game.do((g) => g.stores.device.getState().change({ music: 0, sounds: 0 }));
  await expect.poll(() => playing(game)).toEqual([]);
  const way = stroll(game, 6);
  for (let i = 0; i < 8; i++) {
    expect(await playing(game)).toEqual([]);
    await game.page.waitForTimeout(400);
  }
  await way;
  expect(await playing(game)).toEqual([]);
});

test('no feet are heard where none walk: a keeper on wheels, and one that jumps to save the battery', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  const sitsOnWheels = (yes: boolean) =>
    game.do(
      (g, aid) => {
        const { avatar } = g.state().player.profile;
        return g.run({ type: 'profile.update', patch: { avatar: { ...avatar, aid } } }).ok;
      },
      yes ? ('wheelchair' as const) : ('none' as const),
    );
  expect(await sitsOnWheels(true)).toBe(true);
  await stroll(game, 5);
  expect(await steps(game)).toBe(0);
  // whoever gets up on the way walks the rest of it, and that is heard
  await expect.poll(async () => (await game.state()).world.moving).toBe(false);

  expect(await sitsOnWheels(false)).toBe(true);
  await game.do((g) => g.stores.device.getState().change({ batterySaver: true }));
  await stroll(game, 5);
  expect(await steps(game)).toBe(0);

  await game.do((g) => g.stores.device.getState().change({ batterySaver: false }));
  await stroll(game, 5);
  expect(await steps(game)).toBeGreaterThan(2);
});

test('a browser that knows only one volume, as on an iPhone, leaves out what is meant to be hardly heard', async ({
  game,
}) => {
  await listen(game);
  await game.page.addInitScript(() =>
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get: () => 1, set: () => undefined }),
  );
  await game.open({ age: 'kid' });
  await outside(game);
  await firstTouch(game);
  const loud = async () => (await playing(game)).filter(({ muted }) => !muted).map(({ id }) => id);
  await expect.poll(loud).toContain('cozy-hollow');
  await expect.poll(() => heard(game)).toEqual(['weather-birds']);
  const way = stroll(game, 6);
  const ever = new Set<string>();
  for (let i = 0; i < 12; i++) {
    for (const id of await loud()) ever.add(id.replace(/-\d$/, ''));
    await game.page.waitForTimeout(300);
  }
  await way;
  expect(await steps(game)).toBeGreaterThan(2);
  expect([...ever].filter((id) => /^(weather|footstep)-/.test(id))).toEqual([]);
});

test('in the 3D picture the steps come from the feet of the keeper', async ({ game }) => {
  // the smallest one is drawn twice as fast
  await game.open({ age: 'kid', size: 'small', stage: true });
  await game.do((g) => g.quality('low'));
  await outside(game);
  await game.settled();
  expect(await steps(game), 'it stands').toBe(0);
  const way = stroll(game, 200);
  await expect.poll(() => steps(game), { timeout: 60_000 * PATIENCE }).toBeGreaterThan(2);
  await game.do((g) => g.stop());
  await way;
});
