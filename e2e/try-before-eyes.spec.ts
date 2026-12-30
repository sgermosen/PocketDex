/** Scratch of the second pair of eyes for T-274: what lies on every screen, written down, to lay two versions of the app side by side. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ALL_SCREENS, everywhere, openAs } from './support/everybody.ts';
import { test } from './support/game.ts';
import { sameDice, thingsOn } from './support/sizes.ts';

test('eyes before.', async ({ game }) => {
  test.setTimeout(580_000);
  const to = process.env.EYES_TO!;
  mkdirSync(to, { recursive: true });
  await sameDice(game);
  await game.open(openAs({ size: 'phone' }));
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  const all: Record<string, unknown> = {};
  let minute = 0;
  await everywhere(game, ALL_SCREENS, async (screen) => {
    if (all[screen]) return;
    if (screen === 'welcome') await game.page.waitForTimeout(5_000);
    await game.settled(900);
    await game.page.screenshot({ path: `${to}/${screen}.png` });
    all[screen] = await thingsOn(game);
    minute += 1;
    await game.do((g, time) => g.setTime(time), `2026-10-30T15:${String(minute).padStart(2, '0')}`);
  });
  writeFileSync(`${to}/all.json`, JSON.stringify(all));
});
