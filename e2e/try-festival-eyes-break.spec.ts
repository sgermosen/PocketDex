/** Scratch: somebody who did not build the poster tries to break it. */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import { tremble } from './support/tremble.ts';
import { listen } from './support/voice.ts';

type Path = Array<number | 'full' | 'collected'>;
const fill = (game: Game, paths: Record<string, Path>) =>
  game.do((g, wishes) => {
    g.stores.game.setState(({ player }) => {
      const events = Object.fromEntries(
        Object.entries(player.quests.events).map(([run, tasks]) => {
          const wish = wishes[run.slice(0, run.indexOf(':'))];
          if (!wish) return [run, tasks];
          return [
            run,
            tasks.map((task, i) => {
              const { count, meters } = task.objective as { count?: number; meters?: number };
              const done = wish[i] ?? 0;
              return {
                ...task,
                progress: typeof done === 'number' ? done : (count ?? meters)!,
                claimed: done === 'collected',
              };
            }),
          ];
        }),
      );
      return { player: { ...player, quests: { ...player.quests, events } } };
    });
    g.run({ type: 'flag', key: 'ui:test', value: 1 });
  }, paths);
const seen = (game: Game, id: string, year = 2026) =>
  game.do((g, [festival, value]) => g.run({ type: 'flag', key: `seen:festival:${festival}`, value }), [
    id,
    year,
  ] as const);
async function shot(game: Game, name: string, { over = false }: { over?: boolean } = {}): Promise<void> {
  const folder = join(root, '.shots', basename(test.info().file, '.spec.ts'));
  mkdirSync(folder, { recursive: true });
  await game.page.screenshot({ path: join(folder, `${name}.png`) });
  if (over) for (const one of await complaints(game.page)) say(`${name}: ${one}`);
}
const say = (text: string): void => console.log(`EYES ${text}`);
const speak = (game: Game, locale: 'en' | 'es') =>
  game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
const heading = (game: Game) =>
  game.page
    .getByTestId('screen-festival')
    .getByRole('heading')
    .first()
    .getAttribute('aria-label', { timeout: 3_000 })
    .catch(() => 'no heading');
const wallet = async (game: Game) => JSON.stringify((await game.state()).player.wallet);
async function open(game: Game, wait = 700): Promise<void> {
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  await game.page.waitForTimeout(wait);
}
/** Pictures so many milliseconds after now. */
async function film(game: Game, name: string, moments: number[]): Promise<void> {
  const start = Date.now();
  for (const at of moments) {
    await game.page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
    await shot(game, `${name}-${String(at).padStart(4, '0')}`);
  }
}
/** One more festival of the shipped ones takes place now, as an operator can do it. */
const alsoNow = (game: Game, id: string, from: string, to: string) =>
  game.do(
    (g, [festival, start, end]) => {
      g.stores.game.setState(({ content }) => ({
        content: {
          ...content,
          events: content.events.map((one) =>
            one.id === festival ? { ...one, window: { from: start, to: end } } : one,
          ),
        },
      }));
      return g.run({ type: 'tick', activeMs: 0 });
    },
    [id, from, to] as const,
  );

test('1 no festival at all', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await seen(game, 'home-lights');
  await open(game);
  await game.do((g) => {
    g.stores.game.setState(({ content }) => ({ content: { ...content, events: [] } }));
  });
  await game.page.waitForTimeout(700);
  say(`none: screen ${(await game.state()).screen}, ways back ${await game.page.getByTestId('back').count()}`);
  await shot(game, 'none-while-open');
  await game.do((g) => g.nav.reset('globe'));
  await game.do((g) => g.nav.push('festival'));
  await game.page.waitForTimeout(900);
  say(`none again: screen ${(await game.state()).screen}, ways back ${await game.page.getByTestId('back').count()}`);
  await shot(game, 'none-opened');
});

test('2 two posters, and a present on each of them', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('long-light'));
  await alsoNow(game, 'color-day', '2026-06-10', '2026-06-20');
  await seen(game, 'long-light');
  await seen(game, 'color-day');
  await fill(game, { 'long-light': ['full', 'collected', 1], 'color-day': [1, 'full'] });
  say(`two: runs ${Object.keys((await game.state()).player.quests.events).join(' ')}`);
  await shot(game, 'two-globe');
  await open(game);
  await shot(game, 'two-first', { over: true });
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(1_900);
  await shot(game, 'two-first-collected', { over: true });
  // the other one: touched in the middle of nothing, then twice
  await game.page.getByTestId('turn-long-light').dblclick();
  await game.page.waitForTimeout(900);
  say(`two: after turning ${await heading(game)}`);
  await shot(game, 'two-other');
  // turned while a present is on its way
  const collect = game.page.getByTestId('collect');
  if (await collect.count()) {
    await collect.click();
    await game.page.waitForTimeout(200);
    const others = game.page.locator('[data-testid^="turn-"]');
    for (let i = 0; i < 6; i++) await others.nth(i % 2).click();
    await game.page.waitForTimeout(1_800);
    say(`two: after turning in a hurry ${await heading(game)}, ${await wallet(game)}`);
    await shot(game, 'two-in-a-hurry');
  }
});

test('3 a touch right after midnight, before the game has noticed', async ({ game }) => {
  test.setTimeout(150_000);
  const spoken = await listen(game);
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await game.do((g) => g.setTime('2027-01-07T20:00'));
  await seen(game, 'home-lights');
  await fill(game, { 'home-lights': ['full', 1] });
  await open(game);
  say(`midnight before: ${await heading(game)}, ${await wallet(game)}`);
  // the clock goes on, and nobody has told the game yet
  await game.do((g) => {
    const clock = g.services.clock as { now: () => number };
    const before = clock.now.bind(clock);
    clock.now = () => before() + 5 * 3_600_000;
  });
  say(`midnight: ${await game.do((g) => new Date(g.services.clock.now()).toISOString())}`);
  await game.page.getByTestId('collect').click();
  await film(game, 'midnight', [150, 700, 1_600]);
  say(
    `midnight after a touch: ${await heading(game)}, collect ${await game.page.getByTestId('collect').count()}, ${await wallet(game)}, day ${(await game.state()).player.day.dayKey}`,
  );
  if (await game.page.getByTestId('collect').count()) await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(600);
  const start = Date.now();
  await expect
    .poll(() => heading(game), { timeout: 45_000 })
    .not.toBe('Festival of Home Lights')
    .catch(() => say('midnight: nothing has changed for 45 seconds'));
  say(`midnight: ${Math.round((Date.now() - start) / 1000)} s later ${await heading(game)}, ${await wallet(game)}`);
  await game.page.waitForTimeout(1_000);
  await shot(game, 'midnight-new-day');
  say(`midnight sounds: ${(await game.do((g) => g.diary().sounds)).slice(-8).join(' ')}`);
  say(`midnight said: ${JSON.stringify((await spoken()).slice(-4))}`);
});

test('4 the festival ends while the poster is open, and another one begins', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'kid' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await game.do((g) => g.festival('home-lights'));
  await game.do((g) => g.setTime('2027-01-07T23:59'));
  await seen(game, 'home-lights');
  await fill(game, { 'home-lights': ['full', 'collected', 'collected', 'collected', 'full'] });
  await open(game);
  await game.do((g) => g.setTime('2027-01-08T00:01'));
  await film(game, 'ends', [100, 500, 1_200, 2_200]);
  say(`ends: ${await heading(game)}, ${await wallet(game)}, waiting ${(await game.state()).player.personal.length}`);
  say(`ends said: ${JSON.stringify(await spoken())}`);
  await game.do((g) => g.setTime('2027-01-31T23:59'));
  await game.page.waitForTimeout(500);
  await shot(game, 'begins-before');
  await game.do((g) => g.setTime('2027-02-01T00:01'));
  await film(game, 'begins', [100, 600, 1_200, 2_000, 3_200]);
  say(`begins: ${await heading(game)}, flag ${(await game.state()).player.flags['seen:festival:lantern-friends']}`);
  say(`begins said: ${JSON.stringify((await spoken()).slice(-3))}`);
});

test('5 closed at the worst moment', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await fill(game, { 'home-lights': ['full', 'full'] });
  await open(game, 350);
  await shot(game, 'reopen-in-the-middle');
  await game.reopen();
  say(`reopen while it unrolls: flag ${(await game.state()).player.flags['seen:festival:home-lights']}`);
  await open(game, 2_600);
  say(`reopen: hangs now, flag ${(await game.state()).player.flags['seen:festival:home-lights']}`);
  await shot(game, 'reopen-hangs');
  const before = await wallet(game);
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(150);
  await game.reopen();
  say(`reopen in the moment of a present: before ${before}, after ${await wallet(game)}`);
  await open(game, 1_400);
  await shot(game, 'reopen-after-present');
  const claimed = Object.values((await game.state()).player.quests.events)
    .flat()
    .map((one) => one.claimed);
  say(`reopen: ${JSON.stringify(claimed)}`);
});

test('6 hands that are too quick', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.festival('kind-masks'));
  await seen(game, 'kind-masks');
  await fill(game, { 'kind-masks': ['full', 'full', 'full', 'full', 'full'] });
  await open(game);
  const before = await wallet(game);
  // the button and the card at the same time
  await game.page.evaluate(() => {
    const at = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    at('collect')?.click();
    at('card-km-1')?.click();
    at('collect')?.click();
    at('task-km-3')?.click();
  });
  await game.page.waitForTimeout(120);
  await shot(game, 'quick-moment');
  say(`quick: before ${before}, after four touches ${await wallet(game)}`);
  await game.page.waitForTimeout(1_600);
  await shot(game, 'quick-then');
  // hammering for four seconds
  const button = await game.page.getByTestId('collect').boundingBox();
  if (button) {
    const [x, y] = [button.x + button.width / 2, button.y + button.height / 2];
    for (let i = 0; i < 40; i++) {
      await game.page.mouse.click(x, y);
      await game.page.waitForTimeout(100);
      if ((await game.state()).screen !== 'festival') {
        say(`quick: hammering led to ${(await game.state()).screen} after ${i} touches`);
        break;
      }
    }
  }
  const { player, screen } = await game.state();
  say(
    `quick: hammering: ${JSON.stringify(
      Object.values(player.quests.events)
        .flat()
        .map((one) => one.claimed),
    )} on ${screen}`,
  );
  await game.page.waitForTimeout(700);
  await shot(game, 'quick-hammered');
});

test('7 a trembling hand on the way out', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await seen(game, 'home-lights');
  await open(game);
  await tremble(game.page.getByTestId('back'), 'screen-globe');
  await game.page.waitForTimeout(600);
  say(`tremble: back leads to ${(await game.state()).screen}`);
  await game.do((g) => g.nav.reset('globe'));
  await open(game);
  await tremble(game.page.getByTestId('walk'), 'screen-globe');
  await game.page.waitForTimeout(600);
  say(`tremble: walk leads to ${(await game.state()).screen}`);
  await shot(game, 'tremble-walk');
  await game.do((g) => g.nav.reset('globe'));
  await game.do((g) => g.nav.push('quests'));
  await game.at('quests');
  await game.page.waitForTimeout(700);
  await shot(game, 'board');
  await tremble(game.page.getByTestId('screen-quests').getByTestId('festival'), 'screen-festival');
  await game.page.waitForTimeout(800);
  say(`tremble: the row leads to ${(await game.state()).screen}`);
  await game.page.getByTestId('screen-festival').getByTestId('back').click();
  await game.page.waitForTimeout(600);
  say(`tremble: back from the row leads to ${(await game.state()).screen}`);
});

test('8 a grandmother with weak eyes on the smallest phone', async ({ game }) => {
  test.setTimeout(240_000);
  const spoken = await listen(game);
  await game.open({ age: 'kid', size: 'small', letters: 2 });
  await game.do((g) => g.festival('first-day-brave'));
  await game.do((g) =>
    g.stores.device
      .getState()
      .change({ readAloud: true, calmMotion: true, leftHanded: true, bigButtons: true, highContrast: true } as never),
  );
  await fill(game, { 'first-day-brave': ['collected', 1, 'full'] });
  const both = async (name: string, over = true): Promise<void> => {
    for (const tongue of ['en', 'es'] as const) {
      await speak(game, tongue);
      await game.page.waitForTimeout(500);
      await shot(game, `${name}.${tongue}`, { over });
    }
  };
  await speak(game, 'es');
  await open(game, 1_100);
  await shot(game, 'large-present.es', { over: true });
  await game.page.getByTestId('task-fd-2').evaluate((one: HTMLElement) => one.click());
  await game.page.waitForTimeout(700);
  await shot(game, 'large-task.es', { over: true });
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(300);
  await shot(game, 'large-moment.es', { over: true });
  await game.page.waitForTimeout(1_400);
  await shot(game, 'large-then.es', { over: true });
  await fill(game, { 'first-day-brave': ['collected', 'collected', 'collected', 'collected', 'full'] });
  await game.page.waitForTimeout(500);
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(2_400);
  await shot(game, 'large-waiting.es', { over: true });
  say(`large said: ${JSON.stringify((await spoken()).slice(-8))}`);
  await game.page.setViewportSize({ width: 320, height: 3_600 });
  await both('large-waiting-whole');
  await game.page.setViewportSize(SIZES.small);
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await game.do((g) => g.setTime('2027-09-09T15:00'));
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({ player: { ...player, bag: { ...player.bag, 'memory-lantern': 1 } } }));
  });
  await open(game);
  await both('large-next');
  await game.page.setViewportSize({ width: 320, height: 2_400 });
  await both('large-next-whole');
});

test('9 no network, and nothing was fetched', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.offline(true));
  await game.do((g) => g.festival('home-lights'));
  say(`offline: pack ${await game.do((g) => g.services.assets.pack('home-lights').state)}`);
  await fill(game, { 'home-lights': ['collected', 1] });
  await open(game, 2_600);
  say(`offline: pack ${await game.do((g) => g.services.assets.pack('home-lights').state)}`);
  await shot(game, 'offline', { over: true });
  await game.page.setViewportSize({ width: 390, height: 2_300 });
  await game.page.waitForTimeout(600);
  await shot(game, 'offline-whole');
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({
      player: { ...player, album: { ...player.album, hearthold: { seen: 1, purified: 1, prismatic: 0 } as never } },
    }));
  });
  await game.page.waitForTimeout(500);
  await shot(game, 'offline-whole-met');
  await game.do((g) => g.offline(false));
  await game.page.waitForTimeout(4_000);
  say(`online again: pack ${await game.do((g) => g.services.assets.pack('home-lights').state)}`);
  await shot(game, 'online-again');
});

test('10 late in the evening', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await game.do((g) => g.setTime('2026-12-20T21:30'));
  await seen(game, 'home-lights');
  await open(game);
  await shot(game, 'evening-poster');
  await game.page.getByTestId('walk').click();
  await game.page.waitForTimeout(900);
  await shot(game, 'evening-globe');
});

test('11 on a walk with the poster in the hand', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    await g.festival('home-lights');
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
  await seen(game, 'home-lights');
  await fill(game, { 'home-lights': [560, 1] });
  await open(game);
  await shot(game, 'walking-before', { over: true });
  await game.do((g) => g.walk(50, 45));
  await game.page.waitForTimeout(300);
  await shot(game, 'walking-further');
  await game.do((g) => g.walk(60, 45));
  await film(game, 'walking-done', [100, 700, 1_500]);
  say(`walking: ${await wallet(game)}, note ${await game.page.getByText(/^Done: /).count()}`);
  // a present that brings thread: what lies over the wall then?
  await fill(game, { 'home-lights': ['collected', 'collected', 'full'] });
  await game.page.waitForTimeout(300);
  await game.page.getByTestId('collect').click();
  await film(game, 'thread', [300, 900, 1_600]);
});

test('12 the first visit, and a present waits already', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('harvest-thanks'));
  await fill(game, { 'harvest-thanks': ['full'] });
  await game.tap('Harvest of Thanks');
  await game.at('festival');
  await film(game, 'first', [150, 500, 900, 1_300, 1_700, 2_200, 2_800, 3_600]);
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await game.page.setViewportSize(SIZES.small);
  await game.do((g) => {
    g.run({ type: 'flag', key: 'seen:festival:harvest-thanks', value: 0 });
  });
  await speak(game, 'es');
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  await film(game, 'first-small', [500, 1_300, 1_900, 2_600, 3_600]);
});

test('13 in the middle of the unrolling somebody wants something else', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('moon-journey'));
  await fill(game, { 'moon-journey': ['full'] });
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  await game.page.waitForTimeout(450);
  await game.page.getByTestId('hud-keeper').click();
  await game.page.waitForTimeout(1_200);
  say(`away: ${(await game.state()).screen}, flag ${(await game.state()).player.flags['seen:festival:moon-journey']}`);
  await shot(game, 'away-there');
  await game.do((g) => g.nav.back());
  await game.at('festival');
  await film(game, 'away-back', [200, 900, 1_600, 2_600]);
  say(`away: back, flag ${(await game.state()).player.flags['seen:festival:moon-journey']}`);
  // pulled while it unrolls
  await game.do((g) => g.nav.back());
  await game.do((g) => {
    g.run({ type: 'flag', key: 'seen:festival:moon-journey', value: 0 });
  });
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  await game.page.waitForTimeout(300);
  await game.page.mouse.move(195, 500);
  await game.page.mouse.wheel(0, 900);
  await film(game, 'pulled', [100, 800, 1_500, 2_400]);
});

test('14 the great moments, opened on every size and in both languages', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('together-days'));
  await seen(game, 'together-days', 2027);
  for (const size of ['small', 'phone', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    for (const tongue of ['en', 'es'] as const) {
      await speak(game, tongue);
      const name = (state: string) => `${state}.${size}.${tongue}`;
      await fill(game, { 'together-days': [1] });
      await open(game, 1_000);
      await shot(game, name('open'), { over: true });
      await game.page.getByTestId('task-td-4').evaluate((one: HTMLElement) => one.click());
      await game.page.waitForTimeout(700);
      await shot(game, name('task'), { over: true });
      await game.do((g) => g.nav.back());
      await fill(game, { 'together-days': ['collected', 'collected', 'collected', 'full', 1] });
      await open(game, 1_200);
      await shot(game, name('wear'), { over: true });
      await game.do((g) => g.nav.back());
      await fill(game, { 'together-days': ['collected', 'collected', 'collected', 'collected', 'full'] });
      await open(game, 1_200);
      await shot(game, name('last'), { over: true });
      await game.page.getByTestId('collect').click();
      await game.page.waitForTimeout(350);
      await shot(game, name('moment'));
      await game.page.waitForTimeout(2_300);
      await shot(game, name('gate'), { over: true });
      await game.do((g) => {
        g.nav.back();
        g.stores.game.setState(({ player }) => ({ player: { ...player, personal: [] } }));
      });
      await game.at('globe');
    }
  }
});

test('15 other phones', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('lantern-friends'));
  await seen(game, 'lantern-friends', 2027);
  for (const size of ['android', 'wide', 'closed', 'book', 'square'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await fill(game, { 'lantern-friends': [1] });
    await open(game, 900);
    await shot(game, `other-${size}`, { over: true });
    await game.do((g) => g.nav.back());
    await fill(game, { 'lantern-friends': ['collected', 'full'] });
    await open(game, 1_200);
    await shot(game, `other-${size}-present`, { over: true });
    await game.do((g) => g.nav.back());
    await game.at('globe');
  }
});

test('16 what a child hears who cannot read', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await game.do((g) => g.festival('seed-and-spark'));
  await fill(game, { 'seed-and-spark': ['collected', 'collected', 'collected', 'full', 'full'] });
  const mark = async (what: string) => say(`heard ${what}: ${JSON.stringify((await spoken()).splice(0))}`);
  await open(game, 2_800);
  await mark('after the first visit');
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(1_900);
  await mark('after the first present');
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(2_600);
  await mark('after the last present');
  await game.page.getByTestId('gate').click();
  await mark('at the gate');
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await open(game, 1_300);
  await mark('when it is opened again');
});

test('17 a year later, and a flight to the west', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await seen(game, 'home-lights');
  await fill(game, { 'home-lights': ['collected', 'collected', 'collected', 'collected', 'collected'] });
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({
      player: { ...player, album: { ...player.album, hearthold: { seen: 1, purified: 1, prismatic: 0 } as never } },
    }));
  });
  await game.do((g) => g.setTime('2027-12-16T15:00'));
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  await game.page.waitForTimeout(500);
  await shot(game, 'year-unrolls');
  await game.page.waitForTimeout(2_600);
  await game.page.setViewportSize({ width: 390, height: 2_300 });
  await game.page.waitForTimeout(500);
  await shot(game, 'year-later');
  say(`year: ${JSON.stringify((await game.state()).player.quests.events)}`.slice(0, 400));
  await game.page.setViewportSize(SIZES.phone);
  await game.do((g) => g.nav.back());
  // the festival is over at home, and then the family flies to where it is still yesterday
  await game.do((g) => g.setTime('2028-01-08T00:20+01:00'));
  await game.do((g) => g.setTime('2028-01-07T18:40-05:00'));
  await game.page.waitForTimeout(600);
  await shot(game, 'flight-globe');
  const door = game.page.getByTestId('festival').first();
  say(
    `flight: day of the game ${(await game.state()).player.day.dayKey}, button ${await door.getAttribute('aria-label').catch(() => 'none')}`,
  );
  if (await door.count()) {
    await door.click();
    await game.page.waitForTimeout(900);
    say(`flight: leads to ${await heading(game)}`);
    await shot(game, 'flight-poster');
  }
});

test('18 the keeper of a festival that is over: somebody comes back', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await fill(game, { 'home-lights': ['full', 'full', 'full', 'full', 'full'] });
  await game.do((g) => g.setTime('2027-01-20T10:00'));
  await film(game, 'over', [200, 900, 2_000, 3_500]);
  say(`over: ${await wallet(game)}, waiting ${(await game.state()).player.personal.map((one) => one.speciesId).join()}`);
});
