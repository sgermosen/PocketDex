/** Scratch: how the little world looks. Deleted when T-180 is finished. */
import { basename, join } from 'node:path';
import type { Game } from './support/game.ts';
import { SIZES, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { root } from './support/ports.mjs';

const REALMS = [
  'cozy-hollow',
  'backyard-wilds',
  'puddle-harbor',
  'crumb-kingdom',
  'hullabaloo-fair',
  'echo-attic',
  'snowdrift-lane',
  'dreamlight-library',
] as const;
const short = (realm: string): string => realm.split('-')[0]!;
const WAY = 'the way through the glass';

async function alone(game: Game): Promise<void> {
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
}
const shoot = (game: Game, name: string): Promise<unknown> =>
  game.page.screenshot({
    path: join(root, '.shots', basename(test.info().file, '.spec.ts'), `${name}.png`),
    timeout: 60_000,
  });

async function show(game: Game, realm: string, covers = { top: 90, bottom: 300 }): Promise<void> {
  const start = Date.now();
  const told = await game.do(
    async (g, { realm, covers }) => {
      const got = await g.services.assets.ensure(realm as never).then(
        () => 'pack',
        (error: unknown) => String(error),
      );
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }) as never);
      g.scene({ kind: 'globe', view: 'overview' }, covers);
      const ready = await g.stage(100_000, 0.6);
      return `${got} ${ready} ${g.awaited().join()}`;
    },
    { realm, covers },
  );
  console.log(`${realm} ${told} ${Math.round((Date.now() - start) / 1000)} s`);
}

test.setTimeout(900_000);

/** Somebody walks with this family, so somebody is at home in the globe. */
const friend = (game: Game, speciesId: string): Promise<unknown> =>
  game.do((g, speciesId) => {
    g.give([{ type: 'creature', speciesId }]);
    const mine = Object.values(g.state().player.creatures).find((one) => one.speciesId === speciesId);
    g.run({ type: 'creature.buddy', uid: mine!.uid });
  }, speciesId);

const drag = async (game: Game, degrees: number): Promise<void> => {
  const far = degrees / 0.35;
  await game.page.mouse.move(195 - far / 2, 400);
  await game.page.mouse.down();
  await game.page.mouse.move(195 + far / 2, 400, { steps: 6 });
  await game.page.waitForTimeout(400);
  await game.page.mouse.up();
  await game.do((g) => g.stage(60_000, 0.5));
};

const FRIENDS = ['snoozle', 'plumpo'];
for (const pair of [0, 1, 2, 3])
  test(`look world ${pair}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 240, height: 360 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await game.do((g) => g.quality('normal'));
    for (const [i, realm] of REALMS.slice(pair * 2, pair * 2 + 2).entries()) {
      await friend(game, FRIENDS[i]!);
      await game.do((g) => g.stores.game.setState(({ player }) => ({ player: { ...player, outing: null } }) as never));
      await show(game, realm);
      for (const light of ['asleep', 'day'] as const) {
        if (light === 'day') await game.do((g) => g.run({ type: 'outing.start', together: true }));
        for (const size of ['tablet', 'small', 'phone'] as const) {
          await game.page.setViewportSize(SIZES[size]);
          await game.do((g) => g.stage(60_000, 0.4));
          await shoot(game, `w-${short(realm)}-${light}-${size}`);
        }
        if (light === 'day') continue;
        for (const turned of [1, 2]) {
          await drag(game, 90);
          await shoot(game, `w-${short(realm)}-turn${turned}`);
        }
      }
      await game.page.setViewportSize({ width: 240, height: 360 });
    }
  });

for (const calm of [false, true])
  test(`look film ${calm ? 'calm' : 'flight'}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 300, height: 620 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await friend(game, 'snoozle');
    await game.do(async (g, calm) => {
      g.quality('normal');
      if (calm) g.stores.device.getState().change({ calmMotion: true } as never);
      await g.place();
      g.scene({ kind: 'empty' });
    }, calm);
    await game.page.waitForTimeout(3_000);
    await holdTime(game);
    await game.do((g) => {
      g.run({ type: 'outing.start', together: true });
      g.scene({ kind: 'globe', view: 'follow' }, { top: 90, bottom: 180 });
    });
    const kind = calm ? 'calm' : 'down';
    // from the very first picture that anybody can see
    for (let i = 0; i < 300; i++) {
      await pass(game, 0.1);
      if (await game.do((g) => g.state().stageReady)) break;
    }
    const flying = (): Promise<boolean> => game.do((g, way) => g.awaited().includes(way), WAY);
    for (let i = 0; i < 26; i++) {
      await shoot(game, `${kind}-${String(i).padStart(2, '0')}`);
      await pass(game, 0.25);
      if (i > 3 && !(await flying())) break;
    }
    await shoot(game, `${kind}-end`);
    if (!process.env.CI) return;
    await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }, { top: 90, bottom: 180 }));
    for (let i = 0; i < 26; i++) {
      await shoot(game, `${kind}-back-${String(i).padStart(2, '0')}`);
      await pass(game, 0.25);
      if (i > 3 && !(await flying())) break;
    }
    await shoot(game, `${kind}-back-end`);
  });

for (const realm of ['snowdrift-lane', 'cozy-hollow'] as const)
  test(`look shake ${short(realm)}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 360, height: 420 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await friend(game, 'snoozle');
    // without its pack: this is what somebody without a network sees
    await game.do(
      async (g, realm) => {
        g.quality('normal');
        g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }) as never);
        g.scene({ kind: 'globe', view: 'overview' }, { top: 10, bottom: 10 });
        return g.stage(100_000, 0.6);
      },
      realm,
    );
    await holdTime(game);
    await shoot(game, `shake-${short(realm)}-before`);
    await game.page.mouse.click(180, 130);
    for (const [i, wait] of [0.15, 0.2, 0.3, 0.5, 1, 2, 3].entries()) {
      await pass(game, wait);
      await shoot(game, `shake-${short(realm)}-${i}`);
    }
    const spot = (await game.do((g) => g.touchables())).find(({ tap }) => tap.on === 'creature');
    console.log('the friend is at', JSON.stringify(spot));
    if (!spot) return;
    await game.page.mouse.click(spot.x, spot.y);
    for (const [i, wait] of [0.3, 0.4, 0.4].entries()) {
      await pass(game, wait);
      await shoot(game, `glad-${short(realm)}-${i}`);
    }
  });

test('look screens', async ({ game }) => {
  for (const size of ['phone', 'small', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.open({ age: 'kid', stage: true });
    await friend(game, 'snoozle');
    await game.do((g) => {
      g.quality('normal');
      g.nav.reset('globe');
    });
    console.log(size, await game.do((g) => g.stage(100_000, 0.6)));
    await game.page.waitForTimeout(500);
    await shoot(game, `screen-${size}`);
  }
});
