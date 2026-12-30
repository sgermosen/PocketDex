/** Scratch: how close a shadow may lie to its thing. Deleted when T-180 is finished. */
import { basename, join } from 'node:path';
import type { Game } from './support/game.ts';
import { PATIENCE, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';

declare global {
  interface Window {
    shadowBias?(value: number): void;
  }
}
const shoot = (game: Game, name: string): Promise<unknown> =>
  game.page.screenshot({
    path: join(root, '.shots', basename(test.info().file, '.spec.ts'), `${name}.png`),
    timeout: 90_000,
  });

test.setTimeout(600_000);
test('eyes shadow: five values', async ({ game }) => {
  await game.page.addInitScript(() => {
    const NAME = 'viroSetLightShadowBias';
    let lamp = 0;
    Object.defineProperty(Object.prototype, NAME, {
      configurable: true,
      set(first: (...args: number[]) => void) {
        let now = first;
        Object.defineProperty(this, NAME, {
          configurable: true,
          enumerable: true,
          get:
            () =>
            (...args: number[]): void => {
              lamp = args[0]!;
              now(...args);
            },
          set: (next: (...args: number[]) => void) => {
            now = next;
          },
        });
        window.shadowBias = (value) => now(lamp, value);
      },
    });
  });
  await game.page.setViewportSize({ width: 240, height: 360 });
  await game.open({ age: 'kid', stage: true });
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
  const told = await game.do(async (g, ms) => {
    g.quality('normal');
    g.give([{ type: 'creature', speciesId: 'snoozle' }]);
    g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
    g.scene({ kind: 'globe', view: 'overview' }, { top: 90, bottom: 280 });
    return `${await g.stage(ms, 1)} ${g.awaited().join()}`;
  }, 100_000 * PATIENCE);
  console.log(told);
  await game.page.setViewportSize(SIZES.tablet);
  const row = async (name: string, values: readonly number[]): Promise<void> => {
    await game.do((g) => g.stage(60_000, 0.6));
    for (const value of values) {
      await game.page.evaluate((value) => window.shadowBias!(value), value);
      await game.do((g) => g.stage(60_000, 0.2));
      await shoot(game, `${name}-${String(value * 10_000).padStart(2, '0')}`);
    }
  };
  await row('evening', [0.004, 0.0025, 0.0018, 0.0012, 0.0008]);
  await game.do((g) => g.quality('high'));
  await row('high', [0.004, 0.0018, 0.0012, 0.0008]);
  await game.do((g) => {
    g.quality('normal');
    g.run({ type: 'outing.start', together: true });
  });
  await game.everythingOnStage({ seconds: 60, longer: 4 });
  await row('day', [0.004, 0.0025, 0.0018, 0.0012, 0.0008]);
});
