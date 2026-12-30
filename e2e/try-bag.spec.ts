/** Scratch: five people play with the bag. Goes away again. */
import { content } from '@game/content';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';
import { makeFriends } from './support/journey.ts';

const MAY = '2026-05-25T15:00';
const EVERYTHING = Object.fromEntries(content.items.map(({ id }, i) => [id, (i % 3) + 1]));
const player = async (game: Game) => (await game.state()).player;
const patch = (game: Game, what: object) =>
  game.do((g, some) => g.stores.game.setState(({ player: before }) => ({ player: { ...before, ...some } })), what);
const open = (game: Game, item?: string) => game.do((g, id) => g.nav.push('bag', id ? { item: id } : undefined), item);
const walk = (game: Game) => game.do((g) => g.run({ type: 'outing.start', together: true }));
const shot = async (game: Game, name: string) => {
  await game.settled(500);
  await game.page.screenshot({ path: `.shots/try-bag/${name}.png` });
};

test('monkey', async ({ game }) => {
  test.setTimeout(400_000);
  await game.open({ age: 'little', at: MAY, size: 'small' });
  await makeFriends(game, ['snoozle', 'plumpo']);
  await patch(game, { bag: EVERYTHING, light: { ...(await player(game)).light, current: 1 } });
  await walk(game);
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let round = 0; round < 12; round++) {
    const { screen } = await game.state();
    if (screen !== 'bag') {
      console.log('LEFT to', screen);
      await game.do((g) => g.nav.reset('globe'));
      await game.page.waitForTimeout(700);
      await open(game);
      await game.settled(300);
    }
    const start = (await player(game)).bag;
    for (let i = 0; i < 20; i++) {
      await game.page.touchscreen.tap(40 + random() * 270, 170 + random() * 390);
      await game.page.waitForTimeout(40 + random() * 120);
    }
    const now = (await player(game)).bag;
    console.log('ROUND', round, (await game.state()).screen, JSON.stringify(Object.fromEntries(Object.entries(start).filter(([id, n]) => now[id] !== n).map(([id, n]) => [id, [n, now[id] ?? 0]]))));
    await shot(game, `monkey-${round}`);
  }
});
