/** Scratch: the globe screen in every size and with every setting. Deleted when T-180 is finished. */
import type { Game, OpenOptions } from './support/game.ts';
import { SIZES, test } from './support/game.ts';

interface Shown {
  size: { width: number; height: number };
  level?: 'low' | 'normal';
  letters?: number;
  change?: Record<string, unknown>;
  friend?: boolean;
  at?: string;
}
const SHOWN: Record<string, Shown> = {
  phone: { size: SIZES.phone, level: 'normal' },
  alone: { size: SIZES.phone, friend: false },
  small: { size: SIZES.small },
  'small-large': { size: SIZES.small, letters: 2, change: { bigButtons: true, leftHanded: true } },
  android: { size: SIZES.android },
  'android-large': { size: SIZES.android, letters: 1.5, change: { leftHanded: true } },
  closed: { size: SIZES.closed },
  tablet: { size: SIZES.tablet, level: 'normal' },
  book: { size: SIZES.book },
  square: { size: SIZES.square },
  large: { size: { width: 1024, height: 1366 } },
  night: { size: SIZES.phone, at: '2026-05-30T21:30' },
};
const friend = (game: Game): Promise<unknown> =>
  game.do((g) => {
    g.give([{ type: 'creature', speciesId: 'snoozle' }]);
    g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
  });

test.setTimeout(300_000);
for (const [name, { size, level = 'low', letters, change = {}, friend: walks = true, at }] of Object.entries(SHOWN))
  test(`eyes screen ${name}.`, async ({ game }) => {
    await game.page.setViewportSize(size);
    const options: OpenOptions = { age: 'kid', stage: true };
    if (letters) options.letters = letters;
    if (at) options.at = at;
    await game.open(options);
    if (walks) await friend(game);
    await game.do(
      (g, { level, change }) => {
        g.quality(level);
        g.stores.device.getState().change(change as never);
        g.nav.reset('globe');
      },
      { level, change },
    );
    await game.everythingOnStage({ seconds: 60 });
    await game.picture(name);
  });

test('eyes screen spoken: read aloud and calm', async ({ game }) => {
  await game.page.setViewportSize(SIZES.phone);
  await game.open({ age: 'kid', stage: true });
  await friend(game);
  await game.do((g) => {
    g.quality('low');
    g.stores.device.getState().change({ readAloud: true, calmMotion: true } as never);
    g.nav.reset('globe');
  });
  await game.everythingOnStage({ seconds: 60 });
  const before = await game.do((g) => g.diary());
  const touch = async (on: string): Promise<void> => {
    const spot = (await game.do((g) => g.touchables())).find(({ tap }) => tap.on === on);
    if (!spot) return console.log('nobody answers for', on);
    await game.page.mouse.click(spot.x, spot.y);
    await game.page.waitForTimeout(700);
  };
  await touch('creature');
  await touch('home');
  await game.picture('spoken', { languages: ['es'] });
  const after = await game.do((g) => g.diary());
  console.log('before', JSON.stringify(before));
  console.log('after', JSON.stringify(after));
});
