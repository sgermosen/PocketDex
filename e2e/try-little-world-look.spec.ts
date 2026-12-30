/** Scratch: how the little world looks. Deleted when T-180 is finished. */
import { basename, join } from 'node:path';
import type { Game } from './support/game.ts';
import { SIZES, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { root } from './support/ports.mjs';

const REALMS = [
  'cozy-hollow',
  'backyard-wilds',
  'puddle-harbor',
  'crumb-kingdom',
  'hullabaloo-fair',
  'echo-attic',
  'snowdrift-lane',
  'dreamlight-library',
] as const;
const short = (realm: string): string => realm.split('-')[0]!;
const WAY = 'the way through the glass';

async function alone(game: Game): Promise<void> {
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
}
const shoot = (game: Game, name: string): Promise<unknown> =>
  game.page.screenshot({
    path: join(root, '.shots', basename(test.info().file, '.spec.ts'), `${name}.png`),
    timeout: 60_000,
  });

async function show(game: Game, realm: string, covers = { top: 90, bottom: 300 }): Promise<void> {
  const start = Date.now();
  const told = await game.do(
    async (g, { realm, covers }) => {
      const got = await g.services.assets.ensure(realm as never).then(
        () => 'pack',
        (error: unknown) => String(error),
      );
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }) as never);
      g.scene({ kind: 'globe', view: 'overview' }, covers);
      const ready = await g.stage(100_000, 0.6);
      return `${got} ${ready} ${g.awaited().join()}`;
    },
    { realm, covers },
  );
  console.log(`${realm} ${told} ${Math.round((Date.now() - start) / 1000)} s`);
}

test.setTimeout(900_000);

test('look first', async ({ game }) => {
  await game.page.setViewportSize({ width: 360, height: 420 });
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  await game.do((g) => g.quality('normal'));
  for (const realm of ['echo-attic', 'backyard-wilds', 'cozy-hollow'] as const) {
    await show(game, realm, { top: 10, bottom: 10 });
    await shoot(game, `first-${short(realm)}`);
  }
});

/** Steps of held time until the picture stands and only the flight is still on its way. */
async function untilReady(game: Game): Promise<string> {
  for (let i = 0; i < 400; i++) {
    await pass(game, 0.1);
    const { left, open } = await game.do((g) => ({ left: g.awaited(), open: g.state().stageReady }));
    if (open && left.every((name) => name === WAY)) return `ready after ${i} steps, left: ${left.join()}`;
    if (i % 20 === 0) await game.page.waitForTimeout(200);
  }
  return 'never ready';
}

for (const calm of [false, true])
  test(`look film ${calm ? 'calm' : 'flight'}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 300, height: 620 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await game.do(async (g, calm) => {
      g.quality('normal');
      if (calm) g.stores.device.getState().change({ calmMotion: true } as never);
      await g.place();
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      g.scene({ kind: 'empty' });
    }, calm);
    await game.page.waitForTimeout(3_000);
    await holdTime(game);
    await game.do((g) => g.scene({ kind: 'globe', view: 'follow' }, { top: 90, bottom: 180 }));
    const kind = calm ? 'calm' : 'down';
    // from the very first picture that anybody can see
    for (let i = 0; i < 300; i++) {
      await pass(game, 0.1);
      if (await game.do((g) => g.state().stageReady)) break;
    }
    for (let i = 0; i < 30; i++) {
      await shoot(game, `${kind}-${String(i).padStart(2, '0')}`);
      await pass(game, 0.2);
    }
    if (!process.env.CI) return;
    console.log(kind, await untilReady(game));
    await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }, { top: 90, bottom: 180 }));
    for (let i = 0; i < (calm ? 12 : 26); i++) {
      await shoot(game, `${kind}-back-${String(i).padStart(2, '0')}`);
      await pass(game, 0.2);
    }
  });

for (const realm of ['snowdrift-lane', 'cozy-hollow'] as const)
  test(`look film shake ${short(realm)}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 360, height: 420 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await game.do((g) => g.quality('normal'));
    await show(game, realm, { top: 10, bottom: 10 });
    await holdTime(game);
    await game.page.mouse.click(180, 230);
    for (const [i, wait] of [0.15, 0.2, 0.3, 0.5, 1, 2, 3].entries()) {
      await pass(game, wait);
      await shoot(game, `shake-${short(realm)}-${i}`);
    }
  });

for (const light of ['asleep', 'day'] as const)
  for (const half of [0, 1])
    test(`look ${light} ${half}`, async ({ game }) => {
      await game.page.setViewportSize(SIZES.phone);
      await game.open({ age: 'kid', stage: true });
      await alone(game);
      await game.do((g, light) => {
        g.quality('normal');
        if (light === 'day') g.run({ type: 'outing.start', together: true });
      }, light);
      for (const realm of REALMS.slice(half * 4, half * 4 + 4)) {
        await show(game, realm);
        await shoot(game, `${light}-${short(realm)}`);
      }
    });

test('look screens', async ({ game }) => {
  for (const size of ['phone', 'small', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.open({ age: 'kid', stage: true });
    await game.do((g) => {
      g.quality('normal');
      g.nav.reset('globe');
    });
    console.log(size, await game.do((g) => g.stage(100_000, 0.6)));
    await game.page.waitForTimeout(500);
    await shoot(game, `screen-${size}`);
  }
});
