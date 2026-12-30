/** Scratch of T-099. A: is a word torn anywhere on a phone with usual letters? B: what would change if texts had no smallest width, as on a phone? */
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { complaints, torn } from './support/friendly.ts';
import { test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

test.describe.configure({ mode: 'parallel' });

for (const [size, letters] of [
  ['small', 1],
  ['phone', 1],
  ['small', 1.3],
  ['phone', 2],
] as const)
  for (let part = 1; part <= 2; part++)
    test(`usual ${size} ${letters} ${part}`, async ({ game }) => {
      test.setTimeout(420_000);
      await game.open(openAs({ size, letters }));
      await everywhere(
        game,
        ALL_SCREENS.filter((_, i) => i % 2 === part - 1),
        async (screen) => {
          await game.settled(500);
          for (const what of await unlikeOnAPhone(game.page)) console.log(`FOUND ${screen} ${size} ${letters}: ${what}`);
        },
      );
    });

const texts = () => {
  const of = (element: HTMLElement) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [left, top, width, height].map((n) => Math.round(n)).join(' ') + ` letters ${Number.parseFloat(getComputedStyle(element).fontSize).toFixed(1)}`;
  };
  return [...document.querySelectorAll<HTMLElement>('[dir="auto"]')].filter((one) => one.checkVisibility()).map((one) => [one.textContent!.slice(0, 40), of(one)] as const);
};
for (const [size, letters] of [
  ['small', 2],
  ['small', 1],
  ['phone', 2],
] as const)
  for (let part = 1; part <= 2; part++)
    test(`usual, no smallest width ${size} ${letters} ${part}`, async ({ game }) => {
      test.setTimeout(420_000);
      await game.open(openAs({ size, letters }));
      await everywhere(
        game,
        ALL_SCREENS.filter((_, i) => i % 2 === part - 1),
        async (screen) => {
          await game.settled(500);
          const before = await game.page.evaluate(texts);
          const said = new Set([...(await complaints(game.page)), ...(await torn(front(game)))]);
          const rule = await game.page.addStyleTag({ content: ':where([dir="auto"]) { min-width: 0 }' });
          await game.page.waitForTimeout(700);
          const after = await game.page.evaluate(texts);
          before.forEach(([words, was], i) => {
            const now = after[i];
            if (now && now[0] === words && now[1] !== was) console.log(`CHANGED ${screen} ${size} ${letters}: "${words}": ${was} -> ${now[1]}`);
          });
          for (const what of [...(await complaints(game.page)), ...(await torn(front(game)))])
            if (!said.has(what)) console.log(`WORSE ${screen} ${size} ${letters}: ${what}`);
          for (const what of await unlikeOnAPhone(game.page)) console.log(`UNLIKE ${screen} ${size} ${letters}: ${what}`);
          await rule.evaluate((node) => (node as unknown as Element).remove());
        },
      );
    });
