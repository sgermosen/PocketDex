/** Would a phone and a real tablet lay the poster out as this browser does? */
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

type Path = Array<number | 'full' | 'collected'>;
async function walked(game: Game, path: Path): Promise<void> {
  await game.do((g, wish) => {
    g.stores.game.setState(({ player }) => {
      const { quests } = player;
      const [run, tasks] = Object.entries(quests.events).findLast(([, path]) => path.length)!;
      const now = tasks.map((task, i) => {
        const { count, meters } = task.objective as { count?: number; meters?: number };
        const done = wish[i] ?? 0;
        return {
          ...task,
          progress: typeof done === 'number' ? done : (count ?? meters)!,
          claimed: done === 'collected',
        };
      });
      return { player: { ...player, quests: { ...quests, events: { ...quests.events, [run]: now } } } };
    });
  }, path);
}
const PATHS: Record<string, Path> = {
  middle: ['collected', 'full', 1, 'full', 0],
  over: ['collected', 'collected', 'collected', 'collected', 'collected'],
};

for (const letters of [1, 1.3, 2])
  test(`the poster on real phones, letters ${letters}`, async ({ game }) => {
    test.setTimeout(400_000);
    await game.open({ age: 'kid', letters });
    await game.do((g) => g.festival('first-day-brave'));
    await game.do((g) => g.run({ type: 'flag', key: 'seen:festival:first-day-brave', value: 2026 }));
    await game.do((g) => g.nav.push('festival'));
    await game.at('festival');
    await game.settled(2_500);
    const unlike: string[] = [];
    for (const locale of ['en', 'es'] as const) {
      await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
      for (const [name, path] of Object.entries(PATHS)) {
        await walked(game, path);
        for (const size of ['small', 'phone', 'tablet'] as const) {
          await game.page.setViewportSize(SIZES[size]);
          await game.settled(700);
          unlike.push(...(await unlikeOnAPhone(game.page)).map((what) => `${size} ${locale} ${name}: ${what}`));
        }
      }
    }
    console.log(`LETTERS ${letters}: ${unlike.length} differences\n${unlike.slice(0, 40).join('\n')}`);
    expect(unlike).toEqual([]);
  });

test('the poster between two festivals on real phones', async ({ game }) => {
  test.setTimeout(400_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.give([{ type: 'item', id: 'memory-lantern', qty: 1 }]));
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  const unlike: string[] = [];
  for (const letters of [1, 2]) {
    await game.do((g, times) => g.letters(times), letters);
    for (const size of ['small', 'phone', 'tablet'] as const) {
      await game.page.setViewportSize(SIZES[size]);
      await game.settled(700);
      unlike.push(...(await unlikeOnAPhone(game.page)).map((what) => `${size} next ${letters}: ${what}`));
    }
  }
  console.log(`NEXT: ${unlike.length} differences\n${unlike.slice(0, 40).join('\n')}`);
  expect(unlike).toEqual([]);
});
