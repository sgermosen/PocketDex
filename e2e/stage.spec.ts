/** Every 3D scene without its screen: shows at once when the engine, a model or the light is broken. Look at the pictures in .shots/stage. */
import type { StageCreature, StageScene } from '../apps/mobile/src/contracts/stage.ts';
import { expect, test } from './support/game.ts';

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
