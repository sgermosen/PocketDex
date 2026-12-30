/** Scratch: films of the little world with held time. Deleted when T-180 is finished. */
import { basename, join } from 'node:path';
import type { Game } from './support/game.ts';
import { PATIENCE, SIZES, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { root } from './support/ports.mjs';

const WAY = 'the way through the glass';
const alone = async (game: Game): Promise<void> => {
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
};
const shoot = (game: Game, name: string): Promise<unknown> =>
  game.page.screenshot({
    path: join(root, '.shots', basename(test.info().file, '.spec.ts'), `${name}.png`),
    timeout: 60_000,
  });
const home = async (game: Game, realm = 'cozy-hollow', covers = { top: 60, bottom: 60 }): Promise<void> => {
  const told = await game.do(
    async (g, { realm, covers, ms }) => {
      g.give([{ type: 'creature', speciesId: 'snoozle' }]);
      g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
      await g.services.assets.ensure(realm as never).catch(() => undefined);
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }) as never);
      g.scene({ kind: 'globe', view: 'overview' }, covers);
      return `${await g.stage(ms, 1)} ${g.awaited().join()}`;
    },
    { realm, covers, ms: 100_000 * PATIENCE },
  );
  console.log(realm, told);
};
/** Two fingers in the middle of the picture, from one distance to another in points. */
const pinch = async (game: Game, from: number, to: number, middle: { x: number; y: number }): Promise<void> => {
  const hand = await game.page.context().newCDPSession(game.page);
  const at = (apart: number) => [
    { x: middle.x - apart / 2, y: middle.y, id: 0 },
    { x: middle.x + apart / 2, y: middle.y, id: 1 },
  ];
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from).slice(0, 1) });
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
  for (let i = 1; i <= 12; i++) {
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + ((to - from) * i) / 12) });
    await game.page.waitForTimeout(60);
  }
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await hand.detach();
};

test.setTimeout(600_000);

test('eyes place: another size while everybody looks', async ({ game }) => {
  await game.page.setViewportSize({ width: 300, height: 460 });
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  await game.do((g) => g.quality('low'));
  await home(game);
  await holdTime(game);
  for (const [i, metres] of [400, 1600].entries()) {
    await shoot(game, `place-${i}-before`);
    await game.do((g, metres) => g.place(metres), metres);
    for (const [k, wait] of [0.08, 0.16, 0.24, 0.4, 0.8, 1.6].entries()) {
      await pass(game, wait);
      await shoot(game, `place-${i}-${k}`);
    }
  }
});

test('eyes twice: quick touches one after the other', async ({ game }) => {
  await game.page.setViewportSize({ width: 390, height: 460 });
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  await game.do((g) => g.quality('normal'));
  await home(game, 'cozy-hollow', { top: 10, bottom: 10 });
  await holdTime(game);
  const touch = () => game.page.mouse.click(195, 130);
  await touch();
  for (const [k, wait] of [0.8, 0.8].entries()) {
    await pass(game, wait);
    await shoot(game, `twice-0-${k}`);
  }
  for (const round of [1, 2, 3]) {
    await touch();
    for (const [k, wait] of [0.08, 0.3, 0.6].entries()) {
      await pass(game, wait);
      await shoot(game, `twice-${round}-${k}`);
    }
  }
  for (const [k, wait] of [2, 2, 3, 3].entries()) {
    await pass(game, wait);
    await shoot(game, `twice-after-${k}`);
  }
});

for (const [name, size] of [
  ['tablet', SIZES.tablet],
  ['book', SIZES.book],
  ['square', SIZES.square],
  ['old', { width: 768, height: 1024 }],
] as const)
  test(`eyes close: two fingers on ${name}`, async ({ game }) => {
    await game.page.setViewportSize({ width: size.width / 2, height: size.height / 2 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await game.do((g) => g.quality('low'));
    await home(game, 'cozy-hollow', { top: 45, bottom: 125 });
    await shoot(game, `close-${name}-0`);
    const middle = { x: size.width / 4, y: size.height / 4 };
    for (const round of [1, 2]) await pinch(game, 60, 260, middle).then(() => game.do((g) => g.stage(30_000, 0.5), round));
    await game.page.waitForTimeout(1_500);
    await shoot(game, `close-${name}-1`);
    // nobody touches it for a while
    await game.do((g, ms) => g.stage(ms, 27), 180_000 * PATIENCE);
    await shoot(game, `close-${name}-2`);
  });

test('eyes flight: two fingers and a turn on the way through the glass', async ({ game }) => {
  await game.page.setViewportSize({ width: 300, height: 620 });
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  await game.do(async (g) => {
    g.quality('low');
    g.give([{ type: 'creature', speciesId: 'snoozle' }]);
    g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
    await g.place();
    g.scene({ kind: 'empty' });
  });
  await game.page.waitForTimeout(3_000);
  await holdTime(game);
  await game.do((g) => {
    g.run({ type: 'outing.start', together: true });
    g.scene({ kind: 'globe', view: 'follow' }, { top: 90, bottom: 180 });
  });
  for (let i = 0; i < 400; i++) {
    await pass(game, 0.1);
    if (await game.do((g) => g.state().stageReady)) break;
  }
  const flying = (): Promise<boolean> => game.do((g, way) => g.awaited().includes(way), WAY);
  await pass(game, 1.2);
  await shoot(game, 'flight-00');
  await pinch(game, 240, 60, { x: 150, y: 300 });
  for (let i = 1; i < 40; i++) {
    await pass(game, 0.16);
    await shoot(game, `flight-${String(i).padStart(2, '0')}`);
    if (i > 3 && !(await flying())) break;
  }
  await pass(game, 1);
  await shoot(game, 'flight-end');
});
