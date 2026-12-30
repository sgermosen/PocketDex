/** No word of the app is too pale for old eyes or for a phone in the sun, on every screen and from its top to its end. */
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { pale } from './support/pale.ts';

/** Pulls the longest page in front up by most of its height. false = its end was there already. */
const pullUp = (game: Game): Promise<boolean> =>
  front(game).evaluate((layer) => {
    const [longest] = [...layer.querySelectorAll<HTMLElement>('*')]
      .filter((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight + 1)
      .sort((a, b) => b.scrollHeight - a.scrollHeight);
    if (!longest) return false;
    const before = longest.scrollTop;
    longest.scrollTop += longest.clientHeight * 0.7;
    return longest.scrollTop > before + 1;
  });

for (const size of ['phone', 'small'] as const)
  test(`every word on every screen can be read, ${size}`, async ({ game }) => {
    test.setTimeout(420_000);
    await game.open(openAs({ size }));
    await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
    const all: string[] = [];
    await everywhere(game, ALL_SCREENS, async (_, place) => {
      await game.settled(350);
      const found = new Set<string>();
      for (let pulls = 0; pulls < 12; pulls++) {
        for (const what of await pale(game.page)) found.add(what);
        if (!(await pullUp(game))) break;
        await game.page.waitForTimeout(150);
      }
      if (found.size) await game.page.screenshot({ path: `.shots/pale/${size}.${place}.png` });
      all.push(...[...found].map((what) => `${place}: ${what}`));
    });
    expect(all).toEqual([]);
  });
