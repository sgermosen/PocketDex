/** Scratch: every picture of the flight, so that a computer can look for cuts. Deleted when T-180 is finished. */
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
interface Trip {
  level?: 'low' | 'normal' | 'high';
  glass?: string;
  calm?: boolean;
  radiusM?: number;
  /** From the streets back to the table. */
  home?: boolean;
}
const TRIPS: Record<string, Trip> = {
  day: { level: 'normal' },
  calm: { level: 'high', calm: true },
  starry: { glass: 'globe-starry' },
  calmhome: { level: 'normal', calm: true, home: true },
  home: { level: 'normal', home: true },
};
const flying = (game: Game): Promise<boolean> => game.do((g, way) => g.awaited().includes(way), WAY);

test.setTimeout(900_000);
for (const [name, { level = 'low', glass, calm = false, radiusM = 800, home = false }] of Object.entries(TRIPS))
  test(`eyes trip ${name} on its way`, async ({ game }) => {
    await game.page.setViewportSize({ width: 240, height: 480 });
    await game.open({ age: 'kid', stage: true });
    await game.page.addStyleTag({
      content: `body * { visibility: hidden !important }
        canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
    });
    await game.do(
      async (g, { level, glass, calm, radiusM }) => {
        g.quality(level);
        g.stores.device.getState().change({ calmMotion: calm } as never);
        g.give([{ type: 'creature', speciesId: 'snoozle' }]);
        g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
        if (glass) {
          g.give([{ type: 'cosmetic', id: glass }]);
          const put = g.run({ type: 'wardrobe.equip', slot: 'globe', id: glass });
          console.log('glass', JSON.stringify(put.ok));
        }
        await g.place(radiusM);
        if (calm) {
          g.scene({ kind: 'globe', view: 'overview' }, { top: 60, bottom: 120 });
          await g.stage(120_000, 1);
        } else g.scene({ kind: 'empty' });
      },
      { level, glass, calm, radiusM },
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
    if (home) {
      for (let i = 0; i < 40 && (await flying(game)); i++) await pass(game, 0.4);
      await pass(game, 1.2);
      await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }, { top: 60, bottom: 120 }));
      await pass(game, 0.05);
    } else await pass(game, 0.7);
    for (let i = 0; i < 150; i++) {
      await shoot(game, `${name}-${String(i).padStart(3, '0')}`);
      await pass(game, 0.06);
      if (i > 12 && !(await flying(game))) break;
    }
    for (let i = 0; i < 6; i++) {
      await shoot(game, `${name}-end-${i}`);
      await pass(game, 0.2);
    }
  });
