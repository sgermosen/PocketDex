/** Scratch: the three pages as different people, with the eyes of everybody.spec.ts. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { everywhere, front, openAs } from './support/everybody.ts';
import { complaints, THUMB, torn, unreachable } from './support/friendly.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import { quickFinger } from './support/quick-finger.ts';

const SHOTS = join(root, '.shots/zz-settings-people');
const MINE: ScreenId[] = ['settings', 'credits', 'legal'];
const shoot = (game: Game, name: string) => game.page.screenshot({ path: join(SHOTS, `${name}.png`) });
const change = (game: Game, patch: object) => game.do((g, p) => g.stores.device.getState().change(p), patch);

async function goAs(game: Game, options: OpenOptions, patch: object, look: (screen: ScreenId) => Promise<string[]>) {
  test.setTimeout(240_000);
  mkdirSync(SHOTS, { recursive: true });
  await game.open(openAs(options));
  await change(game, patch);
  await everywhere(game, MINE, async (screen) => {
    for (const what of await look(screen)) console.log(`? ${screen}: ${what}`);
  });
}
const wrongOf = async (game: Game) => [
  ...(await complaints(game.page, THUMB)),
  ...(await torn(front(game))),
];

for (const locale of ['en', 'es'] as const)
  test(`large letters ${locale}`, async ({ game }) => {
    await goAs(game, { size: 'small', letters: 2 }, { calmMotion: true, locale }, async (screen) => {
      await game.settled(350);
      const wrong = await wrongOf(game);
      const list = screen === 'settings' ? game.page.getByTestId('settings-list') : null;
      await shoot(game, `letters-${screen}.${locale}`);
      if (list)
        for (let i = 1; i <= 6; i++) {
          await list.evaluate((one, y) => {
            one.scrollTop = y;
          }, i * 430);
          await game.settled(200);
          wrong.push(...(await complaints(game.page, THUMB)));
          await shoot(game, `letters-${screen}-${i}.${locale}`);
        }
      return [...wrong, ...(await unreachable(front(game)))];
    });
  });

test('left', async ({ game }) => {
  await goAs(game, { size: 'wide' }, { bigButtons: true, leftHanded: true, readAloud: true, calmMotion: true }, async (screen) => {
    await game.settled(350);
    await shoot(game, `left-${screen}.en`);
    return [...(await wrongOf(game)), ...(await unreachable(front(game)))];
  });
});

test('ears', async ({ game }) => {
  await goAs(game, {}, {}, async (screen) => {
    await game.settled(350);
    writeFileSync(join(SHOTS, `ears-${screen}.txt`), await front(game).ariaSnapshot());
    return [];
  });
});

test('quick finger', async ({ game }) => {
  await goAs(game, {}, { calmMotion: true }, (screen) => quickFinger(game, screen));
});

test('folded', async ({ game }) => {
  await goAs(game, { size: 'closed' }, { calmMotion: true }, async (screen) => {
    const wrong: string[] = [];
    for (const size of ['closed', 'book', 'square', 'closed'] as const) {
      await game.page.setViewportSize(SIZES[size]);
      await game.settled(350);
      await shoot(game, `fold-${size}-${screen}.en`);
      wrong.push(...(await complaints(game.page, THUMB)).map((what) => `${size}, ${what}`));
    }
    return wrong;
  });
});
