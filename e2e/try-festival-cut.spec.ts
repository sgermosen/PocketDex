/** Which drawings of the poster are cut off by their own edge? Each picture twice: as it is, and with every drawing free to go beyond its edge. */
import { basename } from 'node:path';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';

const ALL = [
  'home-lights', 'lantern-friends', 'color-day', 'seed-and-spark', 'together-days', 'long-light',
  'moon-journey', 'ice-pop-parade', 'first-day-brave', 'harvest-thanks', 'kind-masks', 'kindness-week',
] as const;
const folder = () => `.shots/${basename(test.info().file, '.spec.ts')}`;
type Path = Array<number | 'full' | 'collected'>;
async function walked(game: Game, path: Path): Promise<void> {
  await game.do((g, wish) => {
    g.stores.game.setState(({ player }) => {
      const { quests } = player;
      const [run, tasks] = Object.entries(quests.events).findLast(([, path]) => path.length)!;
      const now = tasks.map((task, i) => {
        const { count, meters } = task.objective as { count?: number; meters?: number };
        const done = wish[i] ?? 0;
        return { ...task, progress: typeof done === 'number' ? done : (count ?? meters)!, claimed: done === 'collected' };
      });
      return { player: { ...player, quests: { ...quests, events: { ...quests.events, [run]: now } } } };
    });
  }, path);
}
async function twice(game: Game, name: string): Promise<void> {
  const free = 'svg { overflow: visible !important }';
  await game.page.screenshot({ path: `${folder()}/${name}.a.png`, animations: 'disabled' });
  const style = await game.page.addStyleTag({ content: free });
  await game.page.screenshot({ path: `${folder()}/${name}.b.png`, animations: 'disabled' });
  await style.evaluate((one) => (one as unknown as HTMLElement).remove());
}
for (const third of [0, 1, 2])
  test(`cut drawings ${third}`, async ({ game }) => {
    test.setTimeout(400_000);
    await game.open({ age: 'kid' });
    await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
    for (const id of ALL.filter((_, i) => i % 3 === third)) {
      await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
      await game.do((g, festival) => g.festival(festival), id);
      await game.do((g, festival) => g.run({ type: 'flag', key: `seen:festival:${festival}`, value: Number(g.state().player.day.dayKey.slice(0, 4)) }), id);
      await walked(game, ['collected', 'full', 1]);
      await game.page.setViewportSize({ width: 390, height: 2_300 });
      await game.do((g) => g.nav.push('festival'));
      await game.at('festival');
      await game.settled(1_200);
      await twice(game, `${id}-390-en`);
      await game.page.setViewportSize({ width: 320, height: 2_300 });
      await game.settled(500);
      await twice(game, `${id}-320-en`);
      await game.page.setViewportSize({ width: 820, height: 2_300 });
      await game.settled(500);
      await twice(game, `${id}-820-en`);
      await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
      await game.page.setViewportSize({ width: 390, height: 2_300 });
      await walked(game, ['collected', 'collected', 'collected', 'collected', 'collected']);
      await game.settled(1_500);
      await twice(game, `${id}-390-es`);
      await game.do((g) => g.nav.back());
    }
  });
