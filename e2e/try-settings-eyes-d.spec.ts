/** A scratch test of the second pair of eyes on the settings. It is deleted before the task is done. */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { test } from './support/game.ts';
import { root } from './support/ports.mjs';

test('eyes: what keeps the app busy in its first twenty seconds, and the highest bubble', async ({ game }) => {
  test.setTimeout(160_000);
  await game.page.addInitScript(() => {
    const long: Array<[number, number]> = [];
    Object.assign(globalThis, { long });
    new PerformanceObserver((list) => {
      for (const one of list.getEntries()) long.push([Math.round(one.startTime), Math.round(one.duration)]);
    }).observe({ type: 'longtask', buffered: true });
  });
  await game.open({ age: 'kid' });
  const open = await game.page.evaluate(() => Math.round(performance.now()));
  await game.page.waitForTimeout(20_000);
  const long = await game.page.evaluate(() => (globalThis as unknown as { long: Array<[number, number]> }).long);
  console.log(`EYES open at ${open}, long tasks since then: ${JSON.stringify(long.filter(([at]) => at > open - 500))}`);
  await game.do((g) => g.nav.push('legal', { text: 'privacy-for-children' }));
  await game.settled();
  for (let i = 0; i < 5; i++) {
    await game.page.getByTestId('card-next').click();
    await game.settled(500);
  }
  const folder = join(root, '.shots', basename(test.info().file, '.spec.ts'));
  mkdirSync(folder, { recursive: true });
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['small', 320, 568],
    ['tablet', 820, 1180],
  ] as const)
    for (const locale of ['en', 'es'] as const) {
      await game.page.setViewportSize({ width, height });
      await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
      await game.settled(600);
      await game.page.screenshot({ path: join(folder, `highest-${size}.${locale}.png`) });
    }
  await game.page.setViewportSize({ width: 320, height: 568 });
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  for (let i = 0; i < 2; i++) {
    await game.page.getByTestId('card-next').click();
    await game.settled(600);
  }
  await game.page.screenshot({ path: join(folder, 'last-small.en.png') });
});
