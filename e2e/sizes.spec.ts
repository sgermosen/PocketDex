/**
 * An Android phone can lose the report of how large something became (docs/guides/ADD_A_SCREEN.md, section 15), and it never comes again. So nothing
 * may need it: every screen is laid beside the one of a phone that has never told a single size.
 *
 *   npm run e2e -- sizes                 all screens
 *   npm run e2e -- sizes -g "@album"     one of them
 *
 * Pictures of the phone that says nothing: .shots/sizes/<screen>.png
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { TestInfo } from '@playwright/test';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, openAs } from './support/everybody.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import type { Thing } from './support/sizes.ts';
import { loseSizes, sameDice, thingsOn, unlike } from './support/sizes.ts';

test.describe.configure({ mode: 'parallel' });

const SHOTS = join(root, '.shots/sizes');

/** -g with the mark of a screen goes only there. */
function wanted(mine: readonly ScreenId[], { title, config }: TestInfo): ScreenId[] {
  const asked = [config.grep].flat();
  return mine.filter((id) => asked.some((one) => new RegExp(one.source, one.flags).test(`${title} @${id}`)));
}

/** What lies on every screen, once everything has come to rest. */
async function visit(game: Game, screens: readonly ScreenId[], phone: string): Promise<Map<ScreenId, Thing[]>> {
  const seen = new Map<ScreenId, Thing[]>();
  await game.open(openAs({ size: 'phone' }));
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  await everywhere(game, screens, async (screen) => {
    await game.settled(900);
    await game.page.screenshot({ path: join(SHOTS, `${screen}${phone}.png`) });
    seen.set(screen, await thingsOn(game));
  });
  return seen;
}

const PARTS = 4;
for (let part = 0; part < PARTS; part++) {
  const mine = ALL_SCREENS.filter((_, i) => i % PARTS === part);
  test(`every screen is whole although the phone tells no size, ${part + 1} of ${PARTS}`, {
    tag: mine.map((id) => `@${id}`),
  }, async ({ game }) => {
    test.setTimeout(420_000);
    mkdirSync(SHOTS, { recursive: true });
    const screens = wanted(mine, test.info());
    await sameDice(game);
    const told = await visit(game, screens, '.told');
    await loseSizes(game);
    const untold = await visit(game, screens, '');
    const wrong = [...told].flatMap(([screen, things]) =>
      unlike(things, untold.get(screen) ?? []).map((what) => `${screen}, ${what}`),
    );
    expect(wrong).toEqual([]);
  });
}
