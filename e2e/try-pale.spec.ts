/** Scratch: which words are too pale, on every screen and from its top to its end. */
import { mkdirSync } from 'node:fs';
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { test } from './support/game.ts';
import { pale } from './support/pale.ts';

for (const size of ['phone', 'small'] as const)
  test(`too pale on ${size}`, async ({ game }) => {
    test.setTimeout(420_000);
    mkdirSync('.shots/try-pale', { recursive: true });
    await game.open(openAs({ size }));
    await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
    const all = new Map<string, Set<string>>();
    await everywhere(game, ALL_SCREENS, async (_, place) => {
      await game.settled(350);
      const found = new Set<string>();
      for (let step = 0, last = -1; step < 12; step++) {
        for (const what of await pale(game.page)) found.add(what);
        const at = await front(game).evaluate((layer) => {
          const longest = [...layer.querySelectorAll<HTMLElement>('*')]
            .filter((one) => ['auto', 'scroll'].includes(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight + 1)
            .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
          if (!longest) return -1;
          longest.scrollTop += longest.clientHeight * 0.7;
          return Math.round(longest.scrollTop);
        });
        if (at === last || at === -1) break;
        last = at;
        await game.page.waitForTimeout(150);
      }
      if (!found.size) return;
      all.set(place, found);
      await game.page.screenshot({ path: `.shots/try-pale/${size}.${place}.png` });
    });
    for (const [place, found] of all) for (const what of found) console.log(`PALE ${size} ${place}: ${what}`);
  });
