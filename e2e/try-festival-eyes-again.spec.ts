/** Scratch: what was repaired, and festivals that operators make up at the limits of what they may write. */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';
import { root } from './support/ports.mjs';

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
const say = (text: string): void => console.log(`EYES ${text}`);
async function shot(game: Game, name: string, { over = false }: { over?: boolean } = {}): Promise<void> {
  const folder = join(root, '.shots', basename(test.info().file, '.spec.ts'));
  mkdirSync(folder, { recursive: true });
  await game.page.screenshot({ path: join(folder, `${name}.png`) });
  if (over) for (const one of await complaints(game.page)) say(`${name}: ${one}`);
}
const speak = (game: Game, locale: 'en' | 'es') =>
  game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
const packs = (game: Game) =>
  game.page.waitForFunction(
    () => {
      const g = globalThis.__game!;
      return !Object.keys(g.state().player.quests.events)
        .map((run) => g.services.assets.pack(run.slice(0, run.indexOf(':'))).state)
        .includes('loading');
    },
    null,
    { timeout: 60_000 },
  );
async function open(game: Game, wait = 700): Promise<void> {
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  await packs(game);
  await game.page.waitForTimeout(wait);
}
const heading = (game: Game) =>
  game.page
    .getByTestId('screen-festival')
    .getByRole('heading')
    .first()
    .getAttribute('aria-label', { timeout: 3_000 })
    .catch(() => 'no heading');

interface Made {
  id: string;
  name: string;
  tagline?: string;
  description?: string;
  theme?: Record<string, unknown>;
  species?: string[];
  tasks?: number;
  bonus?: Record<string, number>;
}
/** Festivals of the operators take place today. The shipped ones go away, unless some shall stay. */
const makeUp = (game: Game, made: Made[], keep: string[] = []) =>
  game.do(
    (g, [all, stay]) => {
      const goals = [
        { kind: 'walk', meters: 1200 },
        { kind: 'purify', count: 20, mood: 'jumpy' },
        { kind: 'feed', count: 12 },
        { kind: 'together', count: 6 },
        { kind: 'well', count: 5 },
        { kind: 'ribbon', count: 9 },
        { kind: 'softspot', count: 4 },
        { kind: 'hearts', count: 10 },
        { kind: 'levelup', count: 3 },
        { kind: 'hatch', count: 1 },
      ];
      const day = g.state().player.day.dayKey;
      g.stores.game.setState(({ content }) => {
        const events = all.map((one, at) => ({
          id: one.id,
          name: one.name,
          tagline: one.tagline ?? 'Everybody brings a chair',
          description: one.description ?? 'The street belongs to everybody today.',
          window: { from: day, to: day },
          theme: one.theme ?? { particles: 'confetti' },
          species: one.species ?? [],
          spawnShare: 0.2,
          ...(one.bonus ? { bonus: one.bonus } : {}),
          quests: Array.from({ length: one.tasks ?? 0 }, (_, i) => ({
            id: `made-${at}-${i}`,
            tier: 'event',
            order: i + 1,
            eventId: one.id,
            title: 'Grandmothers First, Then the Rest.'.slice(0, 34),
            text: 'Bring something from home that nobody else could possibly have, and tell us all about it.',
            objective: goals[i % goals.length],
            rewards: [
              { type: 'buttons', amount: 12_500 },
              { type: 'thread', amount: 1_000 },
              { type: 'item', id: 'cinnamon-star', qty: 25 },
              { type: 'item', id: 'picnic-blanket', qty: 2 },
              { type: 'cosmetic', id: 'ribbon-candlelight' },
            ].slice(0, 1 + (i % 5)),
          })),
        }));
        const quests = events.flatMap((one) => one.quests);
        return {
          content: {
            ...content,
            events: [...events, ...content.events.filter(({ id }) => stay.includes(id))],
            questById: new Map<string, unknown>([
              ...content.questById,
              ...quests.map((quest) => [quest.id, quest] as const),
            ]),
          } as never,
        };
      });
      return g.run({ type: 'tick', activeMs: 0 });
    },
    [made, keep] as const,
  );

const TAGLINE = 'Bring a chair, a cake, a grandmother, a ball and everybody you know by first name'.slice(0, 80);
const DESCRIPTION =
  'The whole street has been swept, the lamps have been polished and somebody has found the big pot again. There are three kinds of soup, nine kinds of music and exactly one bench, which is why everybody sits very close together.'.slice(
    0,
    220,
  );

test('1 the longest that an operator may write', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  const made: Made[] = [
    {
      id: 'long-words',
      name: 'Neighbourhood Lantern and Pumpkin Parade',
      tagline: TAGLINE,
      description: DESCRIPTION,
      theme: { icon: 'candle', sky: ['#2b2f77', '#f2a65a'], accent: '#7ad1ff', particles: 'stars' },
      species: ['knotlight', 'tanglebright', 'latecomet', 'hearthold', 'crumplet'],
      tasks: 9,
      bonus: { hearts: 1.5 },
    },
  ];
  await makeUp(game, made);
  await seen(game, 'long-words');
  await fill(game, { 'long-words': ['collected', 'full', 3, 'full', 1] });
  await open(game);
  for (const size of ['small', 'phone', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.settled(900);
    await shot(game, `limits.${size}`, { over: true });
    await game.page.setViewportSize({ width: SIZES[size].width, height: 3_400 });
    await game.settled(700);
    await shot(game, `limits-whole.${size}`, { over: true });
  }
  await game.page.setViewportSize(SIZES.small);
  await game.page.getByTestId('collect').click();
  await game.settled(1_900);
  await shot(game, 'limits-collected.small', { over: true });
  say(`limits: unlike on a phone ${(await unlikeOnAPhone(game.page)).join(' | ') || 'nothing'}`);
});

test('2 names that were never cut, and nothing to do', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  const names: Array<[string, string]> = [
    ['umlaut', 'Straßenmusikantentreffen Nordviertel Süd'],
    ['kana', 'お祭り'],
    ['cyrillic', 'Праздник нашего двора и соседних улиц!'],
    ['one', 'Vielfaltsnachbarschaftsgartenfest'],
    ['short', 'Go!'],
    ['numbers', '100 Years of Our Street: 1926–2026'],
  ];
  for (const [id, name] of names) {
    await makeUp(game, [{ id, name, tasks: id === 'umlaut' ? 1 : id === 'one' ? 2 : 0 }]);
    await seen(game, id);
    await open(game);
    for (const size of ['small', 'phone'] as const) {
      await game.page.setViewportSize(SIZES[size]);
      await game.settled(500);
      await shot(game, `name-${id}.${size}`, { over: true });
    }
    await game.do((g) => g.nav.back());
    await game.at('globe');
  }
});

test('3 four at once', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.festival('long-light'));
  await makeUp(
    game,
    [
      { id: 'fair-a', name: 'Street Fair', theme: { icon: 'sofa', particles: 'confetti', accent: '#d8447f' }, tasks: 3 },
      { id: 'fair-b', name: 'Soup Day', theme: { icon: 'no-such-picture', particles: 'confetti' }, tasks: 2 },
      { id: 'fair-c', name: 'Kite Week', theme: { icon: 'star', particles: 'leaves', accent: '#ffffff' }, tasks: 0 },
    ],
    ['long-light'],
  );
  for (const id of ['long-light', 'fair-a', 'fair-b', 'fair-c']) await seen(game, id);
  await fill(game, { 'long-light': ['full', 'full'], 'fair-a': ['full', 1], 'fair-b': [1] });
  await open(game);
  say(`four: first ${await heading(game)}`);
  for (const size of ['small', 'phone', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.settled(700);
    await shot(game, `four.${size}`, { over: true });
  }
  await game.page.setViewportSize(SIZES.small);
  const names = () =>
    game.page
      .locator('[data-testid^="turn-"]')
      .evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? '?').join(', '));
  say(`four: turns ${await names()}`);
  await game.page.getByTestId('turn-fair-c').click();
  await game.settled(700);
  say(`four: then ${await heading(game)}, turns ${await names()}`);
  await shot(game, 'four-other.small', { over: true });
  // a present with thread for the right hand while four buttons hang there
  await game.page.getByTestId('turn-fair-a').click();
  await game.settled(500);
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(1_500);
  await shot(game, 'four-collected.small');
});

test('4 the jar above the poster leads to the shop, and back to the same place', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.festival('moon-journey'));
  await seen(game, 'moon-journey');
  await fill(game, { 'moon-journey': ['collected', 1] });
  await open(game);
  await game.page.getByTestId('guest-boxtimist').scrollIntoViewIfNeeded();
  await game.settled(500);
  const place = async () => Math.round((await game.page.getByTestId('guest-boxtimist').boundingBox())!.y);
  const before = await place();
  for (const door of ['hud-buttons', 'hud-light', 'hud-keeper']) {
    await game.page.getByTestId(door).click();
    await game.page.waitForTimeout(900);
    const { screen } = await game.state();
    await game.do((g) => g.nav.back());
    await game.at('festival');
    await game.settled(600);
    say(`jar: ${door} leads to ${screen}, the friends hang at ${await place()} and were at ${before}`);
  }
  await shot(game, 'jar-back', { over: true });
});

test('5 shadows, tickets and steam', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid' });
  for (const id of ['moon-journey', 'ice-pop-parade', 'first-day-brave', 'together-days', 'harvest-thanks', 'kind-masks']) {
    await game.do((g, festival) => g.festival(festival), id);
    await seen(game, id);
    await fill(game, { [id]: ['collected', 1] });
    await game.page.setViewportSize({ width: 320, height: 2_900 });
    await open(game);
    for (const [size, width, height] of [
      ['small', 320, 2_900],
      ['android', 360, 2_600],
      ['tablet', 820, 2_600],
    ] as const) {
      await game.page.setViewportSize({ width, height });
      for (const tongue of ['en', 'es'] as const) {
        if (size !== 'small' && tongue === 'en') continue;
        await speak(game, tongue);
        await game.settled(450);
        await shot(game, `${id}.${size}.${tongue}`, { over: true });
      }
    }
    if (id === 'harvest-thanks' || id === 'kind-masks') {
      const print = game.page.getByTestId('print');
      for (let i = 0; i < 6; i++) {
        await print.screenshot({ path: join(root, '.shots', 'zz-festival-eyes-again', `steam-${id}-${i}.png`) }).catch(() => undefined);
        await game.page.waitForTimeout(280);
      }
      await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
      await game.settled(400);
      await print.screenshot({ path: join(root, '.shots', 'zz-festival-eyes-again', `steam-${id}-calm.png`) }).catch(() => undefined);
      await game.do((g) => g.stores.device.getState().change({ calmMotion: false }));
    }
    await speak(game, 'en');
    await game.do((g) => g.nav.back());
    await game.at('globe');
  }
});

test('6 the left hand gets thread', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.festival('home-lights'));
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true }));
  await seen(game, 'home-lights');
  await fill(game, { 'home-lights': ['collected', 'collected', 'full', 'full'] });
  await open(game);
  await game.page.getByTestId('collect').click();
  await expect(game.page.getByTestId('hud-thread')).toBeVisible();
  await game.page.waitForTimeout(700);
  await shot(game, 'left-thread.small');
  await game.page.setViewportSize(SIZES.phone);
  await game.page.waitForTimeout(300);
  await shot(game, 'left-thread.phone');
});

test('7 folded and square, after everything has come to rest', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await game.do((g) => g.festival('kind-masks'));
  await seen(game, 'kind-masks');
  await fill(game, { 'kind-masks': ['collected', 'collected', 'full', 'full'] });
  for (const size of ['closed', 'square', 'book', 'android', 'wide'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await open(game, 0);
    await game.settled(1_500);
    await shot(game, `rest-${size}.en`, { over: true });
    const [card, button] = await Promise.all(
      ['card-km-3', 'collect'].map((one) => game.page.getByTestId(one).last().boundingBox()),
    );
    say(`rest: ${size} card ends ${Math.round(button!.y - card!.y - card!.height)} above the button`);
    await game.do((g) => g.nav.back());
    await game.at('globe');
  }
});

test('8 the last midnight under the finger', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.setTime('2027-01-07T20:00'));
  await seen(game, 'home-lights', 2026);
  await fill(game, { 'home-lights': ['full', 'full', 1] });
  await open(game);
  await shot(game, 'midnight-before');
  await game.do((g) => {
    const clock = g.services.clock as { now: () => number };
    const before = clock.now.bind(clock);
    const later = () => {
      clock.now = () => before() + 5 * 3_600_000;
    };
    addEventListener('pointerdown', later, { capture: true, once: true });
  });
  const { wallet } = (await game.state()).player;
  await game.page.getByTestId('collect').click();
  const start = Date.now();
  say(`midnight: ${JSON.stringify(wallet)} -> ${JSON.stringify((await game.state()).player.wallet)}`);
  for (const at of [80, 400, 900, 1_600, 2_600]) {
    await game.page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
    await shot(game, `midnight-${String(at).padStart(4, '0')}`);
  }
  say(`midnight: ${await heading(game)}`);
});

test('9 after a flight to the west', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.setTime('2028-01-07T23:20+01:00'));
  await game.do((g) => g.setTime('2028-01-08T00:20+01:00'));
  await game.do((g) => g.setTime('2028-01-07T18:40-05:00'));
  await game.do((g) => g.nav.push('quests'));
  await game.at('quests');
  await game.settled(600);
  await shot(game, 'west-board', { over: true });
});
