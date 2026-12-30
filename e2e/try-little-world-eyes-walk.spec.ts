/** Scratch: through the real door into the walk, interrupted at the worst moments. Deleted when T-180 is finished. */
import { basename, join } from 'node:path';
import type { Game } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';

const WAY = 'the way through the glass';
const shoot = (game: Game, name: string): Promise<unknown> =>
  game.page.screenshot({
    path: join(root, '.shots', basename(test.info().file, '.spec.ts'), `${name}.png`),
    timeout: 60_000,
  });
const begin = async (game: Game, size: { width: number; height: number } = SIZES.phone): Promise<void> => {
  await game.page.setViewportSize(size);
  await game.open({ age: 'kid', stage: true });
  await game.do(async (g) => {
    g.quality('low');
    g.give([{ type: 'creature', speciesId: 'snoozle' }]);
    g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
    await g.place(500);
    g.nav.reset('globe');
  });
  await game.everythingOnStage({ seconds: 60 });
};
const flying = (game: Game): Promise<boolean> => game.do((g, way) => g.awaited().includes(way), WAY);
const door = async (game: Game): Promise<void> => {
  await game.tap('Start our walk');
  await game.at('handshake');
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await game.hold(['Big thumb', 'Little thumb'], () => game.at('globe'));
};

test.setTimeout(400_000);
test('eyes walk closed: the app is closed in the middle of the flight', async ({ game }) => {
  await begin(game);
  await shoot(game, 'closed-0-asleep');
  await door(game);
  await expect.poll(() => flying(game), { timeout: 60_000 * PATIENCE }).toBe(true);
  for (let i = 0; i < 4; i++) {
    await shoot(game, `closed-1-flight-${i}`);
    await game.page.waitForTimeout(400);
  }
  await game.reopen({ stage: true });
  await game.do((g) => g.quality('low'));
  for (let i = 0; i < 6; i++) {
    await shoot(game, `closed-2-again-${i}`);
    await game.page.waitForTimeout(500);
  }
  await game.everythingOnStage({ seconds: 60 });
  await shoot(game, 'closed-3-walk');
  console.log('screen', await game.do((g) => g.state().screen), 'flying', await flying(game));
  // half an hour later the phone comes out of the pocket
  await game.do(async (g) => g.walk(120, 40));
  await game.reopen({ stage: true });
  await game.everythingOnStage({ seconds: 60 });
  await shoot(game, 'closed-4-later');
  // home, and the globe sleeps again
  await game.tap('To the campfire');
  await game.tap('Home');
  await game.at('campfire');
  await game.everythingOnStage({ seconds: 60 });
  await game.tap('Home');
  await game.tap(/Good night, phone/);
  await game.at('globe');
  await game.everythingOnStage({ seconds: 60 });
  await game.page.waitForTimeout(1_000);
  await shoot(game, 'closed-5-home');
});

test('eyes walk ten: whoever touches everything twice', async ({ game }) => {
  await begin(game);
  const spot = async (on: string) => (await game.do((g) => g.touchables())).find(({ tap }) => tap.on === on)!;
  const glass = await spot('home');
  for (let i = 0; i < 12; i++) await game.page.mouse.click(glass.x + (i % 3) * 20 - 20, glass.y - 60);
  await shoot(game, 'ten-0-drummed');
  const friend = await spot('creature');
  for (let i = 0; i < 4; i++) await game.page.mouse.click(friend.x, friend.y);
  await shoot(game, 'ten-1-friend');
  console.log('screen after the glass and the friend', await game.do((g) => g.state().screen));
  const { sounds } = await game.do((g) => g.diary());
  console.log('sounds', sounds.join());
  const gate = await spot('gate');
  await game.page.mouse.click(gate.x, gate.y);
  await game.page.mouse.click(gate.x, gate.y);
  await expect.poll(() => game.do((g) => g.state().screen)).toBe('saga');
  await game.page.waitForTimeout(1_500);
  await shoot(game, 'ten-2-gate');
  // from one shelf to the other and back, again and again
  for (const tab of ['Garden', 'Globe', 'Album', 'Globe', 'Garden', 'Globe']) {
    await game.tap(tab);
    await game.page.waitForTimeout(250);
  }
  await game.at('globe');
  await game.everythingOnStage({ seconds: 60 });
  await shoot(game, 'ten-3-back');
  // the finger is quicker than the globe
  await game.tap('Garden');
  await game.tap('Globe');
  await game.tap('Start our walk');
  await game.at('handshake');
  await shoot(game, 'ten-4-door');
});

test('eyes walk midnight: a new day comes while the globe sleeps', async ({ game }) => {
  await begin(game, SIZES.small);
  await game.do((g) => g.setTime('23:58'));
  await game.everythingOnStage({ seconds: 60 });
  await shoot(game, 'midnight-0');
  await game.do((g) => g.passTime(5 * 60_000));
  await game.everythingOnStage({ seconds: 60, longer: 3 });
  await shoot(game, 'midnight-1');
  await game.do((g) => g.setTime('07:30'));
  await game.everythingOnStage({ seconds: 60, longer: 3 });
  await shoot(game, 'midnight-2');
});
