/**
 * Every screen of the app, tried as different people. The way through the screens is in support/everybody.ts.
 *
 *   npm run e2e -- everybody                       everybody, everywhere
 *   npm run e2e -- everybody -g garden             one screen as all of them
 *   npm run e2e -- everybody -g "ears only"        one of them everywhere
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TestInfo } from '@playwright/test';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { complaints, torn, unreachable } from './support/friendly.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { root } from './support/ports.mjs';

const SHOTS = join(root, '.shots/everybody');
/** -g with the name of a screen finds everybody by these marks, and `wanted` then goes only there. */
const everyScreen = { tag: ALL_SCREENS.map((id) => `@${id}`) };
function wanted({ title, config }: TestInfo): ScreenId[] {
  const asked = [config.grep].flat();
  return ALL_SCREENS.filter((id) => asked.some((one) => new RegExp(one.source, one.flags).test(`${title} @${id}`)));
}
const speak = (game: Game, locale: 'en' | 'es') =>
  game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
/** Panels have finished their way. In calm mode that is a blink. */
const settled = (game: Game) => game.settled(350);
const shoot = (game: Game, person: string, screen: string) =>
  game.page.screenshot({ path: join(SHOTS, `${person}.${screen}.png`) });

/** Goes through all screens as somebody, collects what is wrong everywhere, and says it at the end. */
async function goAs(
  game: Game,
  options: OpenOptions,
  look: (screen: ScreenId) => Promise<string[]>,
  before: () => Promise<unknown> = async () => {},
): Promise<void> {
  test.setTimeout(240_000);
  await game.open(openAs(options));
  await before();
  const wrong: string[] = [];
  await everywhere(game, wanted(test.info()), async (screen) => {
    wrong.push(...(await look(screen)).map((what) => `${screen}: ${what}`));
  });
  expect(wrong).toEqual([]);
}
const calm = (game: Game) => game.do((g) => g.stores.device.getState().change({ calmMotion: true }));

for (const locale of ['en', 'es'] as const)
  test(`large letters on a small phone, ${locale}`, everyScreen, async ({ game }) => {
    await goAs(
      game,
      { size: 'small', letters: 2 },
      async (screen) => {
        await settled(game);
        await shoot(game, `letters-${locale}`, screen);
        return [...(await complaints(game.page)), ...(await torn(front(game))), ...(await unreachable(front(game)))];
      },
      async () => {
        await calm(game);
        await speak(game, locale);
      },
    );
  });
