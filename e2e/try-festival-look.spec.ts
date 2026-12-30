/** Scratch: every state of the poster in one run. */
import { join } from 'node:path';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';

const folder = join(import.meta.dirname, '..', '.shots', 'zz-festival-look');
const ALL = [
  'home-lights',
  'lantern-friends',
  'color-day',
  'seed-and-spark',
  'together-days',
  'long-light',
  'moon-journey',
  'ice-pop-parade',
  'first-day-brave',
  'harvest-thanks',
  'kind-masks',
  'kindness-week',
];

async function whole(game: Game, name: string, { width = 390, height = 2500, languages = ['en'] as Array<'en' | 'es'> } = {}) {
  await game.page.setViewportSize({ width, height });
  for (const language of languages) {
    await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
    await game.settled(900);
    await game.page.screenshot({ path: join(folder, `${name}.${width}.${language}.png`) });
  }
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
}
/** progress in the order of the path: a number, 'full' or 'fetched' */
async function has(game: Game, id: string, done: Array<number | 'full' | 'fetched'>) {
  await game.do(
    (g, wish) => {
      g.stores.game.setState(({ player }) => {
        const run = Object.keys(player.quests.events).find((key) => key.startsWith(`${wish.id}:`))!;
        const events = {
          ...player.quests.events,
          [run]: player.quests.events[run]!.map((state, i) => {
            const one = wish.done[i] ?? 0;
            const goal = state.objective as { count?: number; meters?: number };
            const need = goal.count ?? goal.meters ?? 1;
            return { ...state, progress: typeof one === 'number' ? one : need, claimed: one === 'fetched' };
          }),
        };
        return { player: { ...player, quests: { ...player.quests, events } } };
      });
      g.run({ type: 'flag', key: 'ui:test', value: 1 });
    },
    { id, done },
  );
}
const seen = (game: Game) =>
  game.do((g) => {
    const year = g.state().player.day.dayKey.slice(0, 4);
    for (const { id } of g.stores.game.getState().content.events) g.run({ type: 'flag', key: `seen:festival:${id}`, value: Number(year) });
  });

test('first', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await has(game, 'home-lights', [2, 1, 0, 0, 0]);
  await game.do((g) => g.nav.push('festival'));
  for (const ms of [500, 350, 350, 500, 700]) {
    await game.page.waitForTimeout(ms);
    await game.page.screenshot({ path: join(folder, `first-${ms}-${Date.now() % 100000}.png`) });
  }
  await game.settled(1500);
  await game.picture('open', { also: ['small', 'tablet'] }).catch((error) => console.log(String(error).slice(0, 1500)));
  await whole(game, 'whole-open', { languages: ['en', 'es'] });
  await whole(game, 'whole-open', { width: 320, languages: ['en', 'es'] });
  await whole(game, 'whole-open', { width: 820, height: 3000, languages: ['en', 'es'] });
});

test('fetch', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('ice-pop-parade'));
  await seen(game);
  await has(game, 'ice-pop-parade', ['fetched', 'full', 1, 'full', 0]);
  await game.do((g) => g.nav.push('festival'));
  await game.settled(1500);
  await game.picture('full', { also: ['small', 'tablet'] }).catch((error) => console.log(String(error).slice(0, 1500)));
  await whole(game, 'whole-full', { languages: ['en', 'es'] });
  await game.page.setViewportSize({ width: 390, height: 844 });
  await game.settled();
  await game.page.getByTestId('collect').click();
  await game.page.waitForTimeout(350);
  await game.page.screenshot({ path: join(folder, 'moment.png') });
  await game.page.waitForTimeout(1500);
  await game.page.screenshot({ path: join(folder, 'after.png') });
  await has(game, 'ice-pop-parade', ['fetched', 'fetched', 'fetched', 'fetched', 'full']);
  await game.settled(1200);
  await game.page.getByTestId('collect').click();
  for (const ms of [600, 700, 500, 1200]) {
    await game.page.waitForTimeout(ms);
    await game.page.screenshot({ path: join(folder, `last-${ms}.png`) });
  }
  await game.picture('waiting', { also: ['small', 'tablet'] }).catch((error) => console.log(String(error).slice(0, 1500)));
  await whole(game, 'whole-waiting', { languages: ['en', 'es'] });
});

test('between', async ({ game }) => {
  await game.open({ at: '2026-05-25T15:00' });
  await game.do((g) => g.nav.push('festival'));
  await game.settled(1200);
  await game.picture('next', { also: ['small', 'tablet'] }).catch((error) => console.log(String(error).slice(0, 1500)));
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({ player: { ...player, bag: { ...player.bag, 'memory-lantern': 1 } } }));
  });
  await whole(game, 'whole-next', { languages: ['en', 'es'] });
});

test('two', async ({ game }) => {
  await game.open();
  await game.do((g) => g.festival('long-light'));
  await seen(game);
  await game.do((g) => {
    g.stores.game.setState(({ content }) => ({
      content: {
        ...content,
        events: content.events.map((event) =>
          event.id === 'kindness-week' ? { ...event, window: { start: '06-10', end: '06-24' } } : event,
        ),
      },
    }));
    g.run({ type: 'flag', key: 'ui:test', value: 1 });
  });
  await game.do((g) => g.nav.push('festival'));
  await game.settled(1200);
  await game.picture('two', { also: ['small', 'tablet'] }).catch((error) => console.log(String(error).slice(0, 1500)));
});

for (const part of [0, 1, 2])
  test(`all ${part}`, async ({ game }) => {
    test.setTimeout(150_000);
    await game.open({ age: 'kid' });
    for (const [i, id] of ALL.entries()) {
      if (i % 3 !== part) continue;
      await game.do((g, festival) => g.festival(festival), id);
      await seen(game);
      await has(game, id, ['fetched', 1, 'full', 0, 0]);
      await game.do((g) => g.nav.push('festival'));
      await whole(game, `all-${id}`, { languages: ['en', 'es'] });
      await game.page.setViewportSize({ width: 390, height: 844 });
      await game.picture(`top-${id}`).catch((error) => console.log(id, String(error).slice(0, 1200)));
      await game.do((g) => g.nav.back());
    }
  });
