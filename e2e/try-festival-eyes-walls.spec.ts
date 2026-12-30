/** Scratch: every poster on the smallest phone and on a tablet, in both languages, and with everybody met. */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';
import { root } from './support/ports.mjs';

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
] as const;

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
const seen = (game: Game, id: string) =>
  game.do(
    (g, festival) =>
      g.run({
        type: 'flag',
        key: `seen:festival:${festival}`,
        value: Number(g.state().player.day.dayKey.slice(0, 4)) - (festival === 'home-lights' && g.state().player.day.dayKey.slice(5) < '02' ? 1 : 0),
      }),
    id,
  );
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
async function shot(game: Game, name: string, { over = false }: { over?: boolean } = {}): Promise<void> {
  const folder = join(root, '.shots', basename(test.info().file, '.spec.ts'));
  mkdirSync(folder, { recursive: true });
  await game.page.screenshot({ path: join(folder, `${name}.png`) });
  if (over) for (const one of await complaints(game.page)) console.log(`EYES ${name}: ${one}`);
}
const speak = (game: Game, locale: 'en' | 'es') =>
  game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);

for (const third of [0, 1, 2])
  test(`walls ${third + 1} of 3`, async ({ game }) => {
    test.setTimeout(240_000);
    await game.open({ age: 'kid' });
    for (const id of ALL.filter((_, i) => i % 3 === third)) {
      await game.do((g, festival) => g.festival(festival), id);
      await seen(game, id);
      await fill(game, { [id]: ['collected', 1] });
      await game.do((g) => g.nav.push('festival'));
      await game.at('festival');
      await packs(game);
      for (const [size, width, height] of [
        ['small', 320, 2_900],
        ['tablet', 820, 2_600],
      ] as const) {
        await game.page.setViewportSize({ width, height });
        for (const tongue of ['en', 'es'] as const) {
          await speak(game, tongue);
          await game.settled(450);
          await shot(game, `${id}.${size}.${tongue}`, { over: true });
        }
      }
      // everybody was met, everything collected, the last one waits for a walk
      await game.do((g, festival) => {
        g.stores.game.setState(({ player, content }) => ({
          player: {
            ...player,
            album: {
              ...player.album,
              ...Object.fromEntries(
                content.events
                  .find((one) => one.id === festival)!
                  .species.map((one) => [one, { seen: 1, purified: 1, prismatic: 0 }]),
              ),
            },
          },
        }));
      }, id);
      await fill(game, { [id]: ['collected', 'collected', 'collected', 'collected', 'collected'] });
      await game.page.setViewportSize({ width: 390, height: 2_300 });
      await game.settled(1_600);
      await shot(game, `${id}.met.es`, { over: true });
      await speak(game, 'en');
      await game.do((g) => g.nav.back());
      await game.at('globe');
      await game.do((g) => {
        g.stores.game.setState(({ player }) => ({ player: { ...player, album: {} } }));
      });
    }
  });

/** Every task of every festival, full: is its whole card between the edge and the button? */
test('every card in sight', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', size: 'small' });
  for (const id of ALL) {
    await game.do((g, festival) => g.festival(festival), id);
    await seen(game, id);
    await fill(game, { [id]: ['full', 'full', 'full', 'full', 'full'] });
    await game.do((g) => g.nav.push('festival'));
    await game.at('festival');
    await game.page.waitForTimeout(900);
    const ids = await game.page.locator('[data-testid^="task-"]').evaluateAll((all) =>
      all.map((one) => (one as HTMLElement).dataset.testid!.slice(5)),
    );
    for (const [name, width, height] of [
      ['small', 320, 568],
      ['phone', 390, 844],
      ['tablet', 820, 1180],
    ] as const) {
      await game.page.setViewportSize({ width, height });
      for (const tongue of ['es', 'en'] as const) {
        await speak(game, tongue);
        for (const task of ids) {
          await game.page.getByTestId(`task-${task}`).evaluate((one: HTMLElement) => one.click());
          await game.page.waitForTimeout(650);
          const [card, button, back] = await Promise.all(
            [`card-${task}`, 'collect', 'back'].map((one) => game.page.getByTestId(one).last().boundingBox()),
          );
          if (!card || !button || !back) console.log(`EYES ${id} ${task} ${name} ${tongue}: something is not there`);
          else {
            const top = Math.round(card.y - (back.y + back.height));
            const bottom = Math.round(button.y - (card.y + card.height));
            if (top < 0 || bottom < 0)
              console.log(
                `EYES ${id} ${task} ${name} ${tongue}: card ${Math.round(card.height)} high, ${top} below the way back, ${bottom} above the button`,
              );
          }
        }
      }
    }
    await game.page.setViewportSize({ width: 320, height: 568 });
    await game.do((g) => g.nav.back());
    await game.at('globe');
  }
});
