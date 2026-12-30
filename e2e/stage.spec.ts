/** Every 3D scene without its screen: shows at once when the engine, a model or the light is broken. Look at the pictures in .shots/stage. */
import type { StageCreature, StageScene, StageTap } from '../apps/mobile/src/contracts/stage.ts';
import type { GameControls } from '../apps/mobile/src/debug/controls.ts';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';

const friend = (speciesId: string): StageCreature => ({ key: speciesId, speciesId });
const SCENES: Record<string, StageScene> = {
  'title-dark': { kind: 'title', lit: false },
  'title-lit': { kind: 'title', lit: true },
  'globe-asleep': { kind: 'globe', view: 'follow' },
  'encounter-mist': { kind: 'encounter', creature: friend('snoozle'), mist: 1, realm: 'cozy-hollow' },
  'encounter-clear': { kind: 'encounter', creature: friend('snoozle'), mist: 0, realm: 'cozy-hollow' },
  'showcase-creature': { kind: 'showcase', subject: { creature: friend('plumpo') }, realm: 'cozy-hollow' },
  match: {
    kind: 'match',
    realm: 'cozy-hollow',
    own: [friend('snoozle'), friend('plumpo'), friend('fortling')],
    ownActive: 0,
    foe: friend('flaplet'),
    resting: [],
  },
};

for (const [name, scene] of Object.entries(SCENES))
  test(name, async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do((g, wanted) => g.scene(wanted), scene);
    expect(await game.do((g) => g.stage(40_000)), 'the scene should be ready').toBe(true);
    await game.picture(name, { languages: ['en'] });
  });

/** Before the handshake the globe sleeps. This is what children see for the rest of the walk. */
test('globe-walk and globe-overview', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.scene({ kind: 'globe', view: 'follow' });
    await g.walk(40, 20);
  });
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
  await game.picture('globe-walk', { languages: ['en'] });
  await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }));
  await game.page.waitForTimeout(2_500);
  await game.picture('globe-overview', { languages: ['en'] });
});

test('showcase-keeper and campfire', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  const keeper = await game.do((g) => {
    const { profile, wardrobe } = g.state().player;
    return { avatar: profile.avatar, equipped: wardrobe.equipped };
  });
  await game.do((g, k) => g.scene({ kind: 'showcase', subject: { keeper: k } }), keeper);
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
  await game.picture('showcase-keeper', { languages: ['en'] });
  await game.do(
    (g, k) => g.scene({ kind: 'campfire', friends: [{ key: 'a', speciesId: 'snoozle' }], keeper: k }),
    keeper,
  );
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
  await game.picture('campfire', { languages: ['en'] });
});

/** Friends of every shape: the picture shows at once when somebody hides somebody else. */
const FAMILY = [
  'snoozle',
  'plumpo',
  'fortling',
  'flaplet',
  'mallowink',
  'blockle',
  'pillowallop',
  'lampkin',
  'bedgehog',
  'cocoamoo',
  'hugworn',
  'soxolo',
];
/** Everybody moves in, and of three dream pots one is empty, one has a seedling and one is in bloom. */
function moveIn(g: GameControls, family: readonly string[]): void {
  g.give([
    ...family.map((speciesId) => ({ type: 'creature' as const, speciesId })),
    { type: 'pot' },
    { type: 'pot' },
    { type: 'item', id: 'seed-small', qty: 2 },
  ]);
  const [, growing, ready] = g.state().player.pots.map(({ id }) => id);
  for (const pot of [growing!, ready!]) g.run({ type: 'pot.plant', pot, item: 'seed-small' });
  // walking all these metres would take longer than this test
  g.stores.game.setState(({ player }) => ({
    player: {
      ...player,
      pots: player.pots.map((pot) =>
        pot.seed ? { ...pot, seed: { ...pot.seed, walked: pot.seed.meters * (pot.id === ready ? 1 : 0.5) } } : pot,
      ),
    },
  }));
}
type Touchables = ReturnType<GameControls['touchables']>;
/** `alive` = until something goes on, too: somebody waves, and letters rise from those who sleep. */
async function everybody(game: Game, alive = false): Promise<void> {
  const [there, awaited] = await game.do(async (g, { ms, whole }) => [await g.stage(ms, whole), g.awaited()] as const, {
    ms: 90_000 * PATIENCE,
    whole: alive ? 1.5 : true,
  });
  expect(there, `everybody should be there, but these files are not: ${awaited.join()}`).toBe(true);
}
/** The garden without a screen in front of it. The camera leaves room for one all the same: `covers` = what it will lie on. */
async function garden(game: Game, focus?: string, covers = { top: 127, bottom: 196 }): Promise<void> {
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
  await game.do((g, wanted) => g.scene({ kind: 'garden', ...wanted.view }, wanted.covers), {
    view: focus ? { focus } : {},
    covers,
  });
  await everybody(game, true);
}
/** On a slow computer one size after the other: E2E_SIZES=tablet npm run e2e -- stage -g garden */
const LOOKS = (process.env.E2E_SIZES?.split(',') ?? ['phone', 'small', 'tablet']) as Size[];
/** A picture on every size, each when the camera stands still. */
async function look(game: Game, name: string): Promise<void> {
  for (const size of LOOKS) {
    await game.page.setViewportSize(SIZES[size]);
    await everybody(game);
    await game.picture(size === 'phone' ? name : `${name}.${size}`, { languages: ['en'] });
  }
  await game.page.setViewportSize(SIZES.phone);
}

test.describe('garden', () => {
  // each of the friends is a file of its own
  test.setTimeout(170_000);
  // a small picture is painted fast, so they arrive sooner. look() makes it big
  test.use({ viewport: { width: 240, height: 360 } });

  test('garden by day', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do(moveIn, FAMILY);
    await garden(game);
    await look(game, 'garden-day');
  });

  test('garden answers a finger: friends, pots, doors and the grass', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do(moveIn, ['snoozle', 'plumpo', 'mallowink']);
    await garden(game, undefined, { top: 20, bottom: 40 });

    const { pots, creatures } = (await game.state()).player;
    /** Friends walk about, so every touch asks again where everybody is. On a slow computer the answer takes a moment. */
    const touch = (wanted: Partial<StageTap>, where: (all: Touchables) => { x: number; y: number }): Promise<void> =>
      expect(async () => {
        const { x, y } = where(await game.do((g) => g.touchables()));
        await game.page.mouse.click(x, y);
        expect(await game.do((g) => g.touched().at(-1))).toMatchObject(wanted);
      }).toPass({ timeout: 30_000 * PATIENCE });
    for (const wanted of [
      ...pots.map(({ id }) => ({ on: 'pot' as const, id })),
      ...(['shop', 'wardrobe', 'photo'] as const).map((to) => ({ on: 'door' as const, to })),
      ...Object.keys(creatures).map((key) => ({ on: 'creature' as const, key })),
    ])
      await touch(wanted, (all) => all.find(({ tap }) => JSON.stringify(tap) === JSON.stringify(wanted))!);
    // in front of the pots, where nobody ever stands
    await touch({ on: 'ground' }, () => ({ x: 120, y: 330 }));
  });

  test('garden from close by: a friend that somebody looks at', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do(moveIn, FAMILY.slice(0, 7));
    const { creatures } = (await game.state()).player;
    await garden(game, Object.values(creatures).find(({ speciesId }) => speciesId === 'mallowink')!.uid);
    await look(game, 'garden-focus');
  });

  test('garden at night', async ({ game }) => {
    await game.open({ age: 'kid', stage: true, at: '2026-05-25T21:00' });
    await game.do(moveIn, FAMILY);
    await garden(game);
    await look(game, 'garden-night');
  });

  test('garden of somebody who has just begun', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do((g) => g.give([{ type: 'creature', speciesId: 'snoozle' }]));
    await garden(game);
    await look(game, 'garden-first');
  });
});
