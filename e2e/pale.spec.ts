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

test('the measure finds a pale word, and leaves hidden ones alone', async ({ page }) => {
  await page.setContent(`
    <style>
      body { margin: 0; background: #fffaf0; font: 700 16px sans-serif; color: #2b2540 }
      p { margin: 0; height: 40px; position: relative }
      .lid { position: absolute; inset: 0; background: linear-gradient(90deg, #264b4a, #2b2540) }
    </style>
    <p>readable</p>
    <p style="color: #e9b44c">honey on paper</p>
    <p style="opacity: 0.3">nearly gone</p>
    <p style="color: #fffaf0">like its paper</p>
    <p style="background: linear-gradient(90deg, #fffaf0 40%, #2b2540 60%); width: 200px">half of it on the dark side</p>
    <p>under a lid <span class="lid"></span></p>
    <p>under a button <span class="lid" style="color: #fffaf0">with words of its own</span></p>
    <p style="mask-image: linear-gradient(transparent, transparent 60%, #000)">under a soft edge</p>
    <p aria-disabled="true" style="color: #ddd">not to be pressed</p>
    <input placeholder="too pale a hint" />
    <style>::placeholder { color: #d8d0c0 }</style>
    <svg height="40"><text y="20" fill="#f3d9a4">a drawn word</text></svg>`);
  const found = (await pale(page)).map((one) => one.match(/"(.*?)"/)![1]);
  expect(found.sort()).toEqual([
    'a drawn word',
    'half of it on the dark side',
    'honey on paper',
    'like its paper',
    'nearly gone',
    'too pale a hint',
  ]);
});
