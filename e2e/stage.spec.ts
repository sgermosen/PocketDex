/** Every 3D scene without its screen: shows at once when the engine, a model or the light is broken. Look at the pictures in .shots/stage. */
import type { StageCreature, StageScene, StageTap } from '../apps/mobile/src/contracts/stage.ts';
import type { GameControls } from '../apps/mobile/src/debug/controls.ts';
import type { Game } from './support/game.ts';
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
const everybody = async (game: Game): Promise<void> => {
  const wait = async (g: GameControls, ms: number) => [await g.stage(ms, true), g.awaited()] as const;
  const [there, awaited] = await game.do(wait, 90_000 * PATIENCE);
  expect(there, `everybody should be there, but these files are not: ${awaited.join()}`).toBe(true);
};
/** The garden without a screen in front of it, but with the camera that leaves room for one. */
async function garden(game: Game, focus?: string): Promise<void> {
  // a small picture is painted fast: so everybody arrives sooner
  await game.page.setViewportSize({ width: 240, height: 360 });
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
  await game.do(
    (g, wanted) => g.scene({ kind: 'garden', ...wanted }, { top: 127, bottom: 196 }),
    focus ? { focus } : {},
  );
  await everybody(game);
}
/** A picture on every size, each when the camera stands still. */
async function look(game: Game, name: string): Promise<void> {
  for (const size of ['phone', 'small', 'tablet'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await everybody(game);
    await game.picture(size === 'phone' ? name : `${name}.${size}`, { languages: ['en'] });
  }
  await game.page.setViewportSize(SIZES.phone);
}

test.describe('garden', () => {
  // each of the friends is a file of its own
  test.setTimeout(170_000);

  test('garden by day: everybody is at home, and answers a finger', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do(moveIn, FAMILY);
    await garden(game);
    await look(game, 'garden-day');

    const { pots, creatures } = (await game.state()).player;
    const friend = Object.values(creatures).find(({ speciesId }) => speciesId === 'mallowink')!;
    const touch = (wanted: StageTap): Promise<void> =>
      // friends walk about, so every touch asks again where they are
      expect(async () => {
        const all = await game.do((g) => g.touchables());
        const spot = all.find(({ tap }) => JSON.stringify(tap) === JSON.stringify(wanted))!;
        await game.page.mouse.click(spot.x, spot.y);
        expect(await game.do((g) => g.touched().at(-1))).toEqual(wanted);
      }).toPass({ timeout: 30_000 * PATIENCE });
    for (const { id } of pots) await touch({ on: 'pot', id });
    for (const to of ['shop', 'wardrobe', 'photo'] as const) await touch({ on: 'door', to });
    await touch({ on: 'creature', key: friend.uid });
    await game.page.mouse.click(195, 630);
    expect(await game.do((g) => g.touched().at(-1))).toMatchObject({ on: 'ground' });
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
