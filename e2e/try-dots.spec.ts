/** Scratch of T-099: which one-line texts become a dot on a phone? Every screen and every page of the gallery, with three sizes of letters. */
import { readFileSync } from 'node:fs';
import { ALL_SCREENS, everywhere, openAs } from './support/everybody.ts';
import { test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

test.describe.configure({ mode: 'parallel' });

const source = readFileSync(new URL('../packages/core/src/nicknames.ts', import.meta.url), 'utf8');
const listOf = (name: string): string[] =>
  [...(source.split(`export const ${name}`)[1]?.split(']')[0] ?? '').matchAll(/'([A-Z][^']+)'/g)].map(([, word]) => word!);
const [FIRST, SECOND] = [listOf('NICKNAME_FIRST'), listOf('NICKNAME_SECOND')];
/** Every first word and every second one several times, in turns that meet in ever new pairs. */
const NAMES = Array.from({ length: 160 }, (_, i) => `${FIRST[i % FIRST.length]} ${SECOND[(i * 7 + Math.floor(i / FIRST.length)) % SECOND.length]}`);
const say = (where: string, all: string[]) => {
  for (const what of all) console.log(`FOUND ${where}: ${what}`);
};
for (const [size, letters] of [
  ['phone', 1],
  ['phone', 1.15],
  ['phone', 1.3],
  ['small', 2],
] as const)
  for (let part = 1; part <= 2; part++)
    test(`every screen ${size} ${letters} ${part}`, async ({ game }) => {
      test.setTimeout(420_000);
      await game.open(openAs({ size, letters }));
      await everywhere(
        game,
        ALL_SCREENS.filter((_, i) => i % 2 === part - 1),
        async (screen) => {
          await game.settled(500);
          say(`${screen} ${size} ${letters}`, await unlikeOnAPhone(game.page));
        },
      );
    });

for (const letters of [1, 1.15, 2])
  test(`every page of the gallery ${letters}`, async ({ game }) => {
    test.setTimeout(420_000);
    await game.open({ age: 'kid', size: 'phone', letters });
    for (const page of ['controls', 'surfaces', 'pieces', 'cosmetics', 'form', 'frame', 'shell', 'story', 'icons', 'type', 'games/big-breaths']) {
      await game.do((g, page) => g.nav.push('gallery', { page }), page);
      await game.page.waitForTimeout(1_500);
      say(`gallery-${page} ${letters}`, await unlikeOnAPhone(game.page).catch((problem: Error) => [`!! ${problem.message.slice(0, 120)}`]));
      await game.do((g) => g.nav.back());
      await game.page.waitForTimeout(400);
    }
  });
