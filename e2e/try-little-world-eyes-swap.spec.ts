/** Scratch: the map of the family arrives while the camera flies. Deleted when T-180 is finished. */
import { basename, join } from 'node:path';
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { root } from './support/ports.mjs';

const WAY = 'the way through the glass';
const shoot = (game: Game, name: string): Promise<unknown> =>
  game.page.screenshot({
    path: join(root, '.shots', basename(test.info().file, '.spec.ts'), `${name}.png`),
    timeout: 60_000,
  });
const flying = (game: Game): Promise<boolean> => game.do((g, way) => g.awaited().includes(way), WAY);

test.setTimeout(600_000);
for (const [name, calm, from, to, after] of [
  ['down', false, 1600, 400, 1.5],
  ['up', false, 400, 1600, 1.5],
  ['waits', false, 800, 400, 0.3],
  ['calm', true, 1600, 400, 0.5],
] as const)
  test(`eyes swap ${name}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 240, height: 480 });
    await game.open({ age: 'kid', stage: true });
    await game.page.addStyleTag({
      content: `body * { visibility: hidden !important }
        canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
    });
    await game.do(
      async (g, { calm, from }) => {
        g.quality('low');
        await g.place(from);
        g.scene({ kind: 'globe', view: 'overview' }, { top: 60, bottom: 120 });
        await g.stage(90_000, 1);
        g.stores.device.getState().change({ calmMotion: calm } as never);
        if (!calm) g.scene({ kind: 'empty' });
      },
      { calm, from },
    );
    await game.page.waitForTimeout(3_000);
    await holdTime(game);
    await game.do((g) => {
      g.run({ type: 'outing.start', together: true });
      g.scene({ kind: 'globe', view: 'follow' }, { top: 60, bottom: 120 });
    });
    for (let i = 0; i < 400; i++) {
      await pass(game, 0.1);
      if (await game.do((g) => g.state().stageReady)) break;
    }
    await pass(game, after);
    await shoot(game, `${name}-00-before`);
    await game.do((g, metres) => g.place(metres), to);
    for (let i = 1; i < 60; i++) {
      await pass(game, i < 4 ? 0.06 : 0.16);
      await shoot(game, `${name}-${String(i).padStart(2, '0')}`);
      if (i > 6 && !(await flying(game))) break;
    }
    await pass(game, 1);
    await shoot(game, `${name}-landed`);
  });
