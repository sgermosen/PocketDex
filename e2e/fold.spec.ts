/**
 * A tablet, and a phone that folds: every screen as it looks there, and what happens to somebody who unfolds the phone in the middle of something.
 *
 *   npm run e2e -- fold                       everything
 *   npm run e2e -- fold -g "in the middle"    only the unfolding
 *   npm run e2e -- fold -g "@album"           one screen in all sizes
 *
 * Pictures of all screens: .shots/fold/<size>.<screen>.png. Side by side they say more than one by one.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { complaints, stretched, torn } from './support/friendly.ts';
import type { Game, Size } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import { sameDice } from './support/sizes.ts';

// the machines of GitHub share the files among them, and this one is long
test.describe.configure({ mode: 'parallel' });

const SHOTS = join(root, '.shots/fold');
const everyScreen = { tag: ALL_SCREENS.map((id) => `@${id}`) };
/** -g with the mark of a screen goes only there. */
const wanted = (title: string): ScreenId[] => {
  const asked = new RegExp(process.env.E2E_ASKED ?? '');
  return ALL_SCREENS.filter((id) => asked.test(`${title} @${id}`));
};
const calm = (game: Game) => game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
const shoot = (game: Game, name: string) => game.page.screenshot({ path: join(SHOTS, `${name}.png`) });

for (const [size, letters] of [
  ['phone', 1],
  ['tablet', 1],
  ['book', 1],
  ['square', 1],
  ['closed', 2],
] as ReadonlyArray<[Size, number]>)
  test(`every screen on "${size}"`, everyScreen, async ({ game }) => {
    test.setTimeout(420_000);
    mkdirSync(SHOTS, { recursive: true });
    // the same people, dice and minutes each time: two pictures of the same screen can be laid on top of each other
    await sameDice(game);
    await game.open(openAs({ size, letters }));
    await calm(game);
    const wrong: string[] = [];
    await everywhere(game, wanted(test.info().title), async (_, place) => {
      await game.settled(500);
      await shoot(game, `${size}.${place}`);
      const found = [...(await complaints(game.page)), ...(await torn(front(game))), ...(await stretched(front(game)))];
      wrong.push(...found.map((what) => `${place}: ${what}`));
    });
    expect(wrong).toEqual([]);
  });

/** Where a 3D picture lies behind the buttons: is somebody large enough, and is nothing cut? */
const ON_STAGE: readonly ScreenId[] = [
  ...(['globe', 'creature', 'glowUp', 'garden', 'shop', 'wardrobe', 'photo', 'match', 'story'] as const),
  ...(['handshake', 'encounter', 'campfire'] as const),
];
for (const [part, mine] of [ON_STAGE.slice(0, 6), ON_STAGE.slice(6)].entries())
  test(`the 3D picture finds its frame in every size, part ${part + 1}`, async ({ game }) => {
    test.setTimeout(600_000);
    mkdirSync(SHOTS, { recursive: true });
    await game.open(openAs({ size: 'closed', stage: true }));
    await calm(game);
    await everywhere(game, mine, async (_, place) => {
      for (const size of ['closed', 'square', 'tablet'] as const) {
        await game.page.setViewportSize(SIZES[size]);
        await game.everythingOnStage();
        await game.settled();
        await shoot(game, `stage-${size}.${place}`);
      }
      await game.page.setViewportSize(SIZES.closed);
    });
  });
