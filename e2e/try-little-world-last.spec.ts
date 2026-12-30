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
      const ready = await g.stage(100_000, 0.3);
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
  const far = degrees / 0.32;
  await game.page.mouse.move(195 - far / 2, 420);
  await game.page.mouse.down();
  await game.page.mouse.move(195 + far / 2, 420, { steps: 4 });
  await game.page.waitForTimeout(500);
  await game.page.mouse.up();
  await settle(game, 0.4);
};
const settle = (game: Game, seconds = 0.1): Promise<unknown> =>
  game.do((g, seconds) => g.stage(60_000, seconds), seconds);
const resize = async (game: Game, size: { width: number; height: number }): Promise<void> => {
  await game.page.setViewportSize(size);
  await game.page.waitForTimeout(300);
  await settle(game);
};
const FRIENDS: Record<string, string> = {
  cozy: 'snoozle',
  backyard: 'plumpo',
  puddle: 'fortling',
  crumb: 'flaplet',
  hullabaloo: 'mallowink',
  echo: 'pillowallop',
  snowdrift: 'bedgehog',
  dreamlight: 'lampkin',
};
const START = { width: 240, height: 360 };

for (const realm of REALMS) {
  const world = async (game: Game): Promise<void> => {
    await game.page.setViewportSize(START);
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await friend(game, FRIENDS[short(realm)]!);
  };
  test(`look night ${short(realm)}`, async ({ game }) => {
    await world(game);
    await game.do((g) => g.quality('normal'));
    await show(game, realm);
    await resize(game, SIZES.phone);
    await shoot(game, `n-${short(realm)}-asleep`);
    for (const turned of [1, 2]) {
      await drag(game, 90);
      await shoot(game, `n-${short(realm)}-turn${turned}`);
    }
    await game.do((g) => g.run({ type: 'outing.start', together: true }));
    await drag(game, 180);
    await game.everythingOnStage({ seconds: 60, longer: 4 });
    await shoot(game, `n-${short(realm)}-day`);
  });
  test(`look sizes ${short(realm)}`, async ({ game }) => {
    await world(game);
    await game.do((g) => g.quality('low'));
    await show(game, realm);
    for (const light of ['asleep', 'day'] as const) {
      if (light === 'day') await game.do((g) => g.run({ type: 'outing.start', together: true }));
      for (const size of ['small', 'tablet'] as const) {
        await resize(game, SIZES[size]);
        await shoot(game, `s-${short(realm)}-${light}-${size}`);
      }
    }
  });
}

for (const realm of REALMS)
  test(`look again ${short(realm)}`, async ({ game }) => {
    await game.page.setViewportSize(START);
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await friend(game, FRIENDS[short(realm)]!);
    await game.do((g) => g.quality('normal'));
    await show(game, realm);
    await resize(game, SIZES.phone);
    await shoot(game, `again-${short(realm)}-asleep`);
    await drag(game, 90);
    await drag(game, 90);
    await shoot(game, `again-${short(realm)}-behind`);
    await game.do((g) => g.run({ type: 'outing.start', together: true }));
    await settle(game, 0.4);
    await shoot(game, `again-${short(realm)}-day`);
    await game.do((g) => g.quality('low'));
    await resize(game, SIZES.small);
    await shoot(game, `again-${short(realm)}-small`);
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
    const film = async (name: string): Promise<void> => {
      for (let i = 0; i < 24; i++) {
        await shoot(game, `${name}-${String(i).padStart(2, '0')}`);
        await pass(game, 0.3);
        if (i > 3 && !(await flying())) break;
      }
      await shoot(game, `${name}-end`);
    };
    await film(kind);
    await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }, { top: 90, bottom: 180 }));
    await film(`${kind}-back`);
  });

for (const realm of ['snowdrift-lane', 'hullabaloo-fair', 'cozy-hollow'] as const)
  test(`look shake ${short(realm)}`, async ({ game }) => {
    await game.page.setViewportSize({ width: 390, height: 460 });
    await game.open({ age: 'kid', stage: true });
    await alone(game);
    await friend(game, 'snoozle');
    // without its pack: this is what somebody without a network sees
    await game.do(async (g, realm) => {
      g.quality('normal');
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }) as never);
      g.scene({ kind: 'globe', view: 'overview' }, { top: 10, bottom: 10 });
      return g.stage(100_000, 0.6);
    }, realm);
    await holdTime(game);
    await shoot(game, `shake-${short(realm)}-before`);
    await game.page.mouse.click(195, 140);
    for (const [i, wait] of [0.2, 0.4, 0.8, 1.6, 3].entries()) {
      await pass(game, wait);
      await shoot(game, `shake-${short(realm)}-${i}`);
    }
    const spot = (await game.do((g) => g.touchables())).find(({ tap }) => tap.on === 'creature');
    if (!spot) return;
    await game.page.mouse.click(spot.x, spot.y);
    for (const [i, wait] of [0.4, 0.5].entries()) {
      await pass(game, wait);
      await shoot(game, `glad-${short(realm)}-${i}`);
    }
  });

for (const [size, language, level] of [
  ['phone', 'en', 'normal'],
  ['phone', 'es', 'normal'],
  ['small', 'es', 'low'],
  ['tablet', 'en', 'low'],
] as const)
  test(`look screens ${size} ${language}`, async ({ game }) => {
    await game.page.setViewportSize(SIZES[size]);
    await game.open({ age: 'kid', stage: true });
    await friend(game, 'snoozle');
    await game.do(
      (g, { language, level }) => {
        g.quality(level);
        g.stores.device.getState().change({ locale: language } as never);
        g.nav.reset('globe');
      },
      { language, level },
    );
    console.log(size, language, await game.do((g) => g.stage(100_000, 0.3)));
    await game.page.waitForTimeout(500);
    await shoot(game, `screen-${size}-${language}`);
  });

test('look story page', async ({ game }) => {
  await game.page.setViewportSize(SIZES.small);
  await game.open({ as: 'new', stage: true });
  await game.do((g) => {
    g.quality('low');
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'flag', key: 'ui:welcome', value: 4 });
    g.nav.reset('welcome');
  });
  for (const [size, locale] of [
    ['small', 'es'],
    ['phone', 'en'],
    ['tablet', 'es'],
  ] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.do((g, locale) => g.stores.device.getState().change({ locale } as never), locale);
    await game.page.waitForTimeout(800);
    console.log(size, await game.do((g) => g.stage(60_000, 0.3)));
    await shoot(game, `story-${size}-${locale}`);
  }
});
