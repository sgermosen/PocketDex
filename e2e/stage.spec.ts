/** Every 3D scene without its screen: shows at once when the engine, a model or the light is broken. Look at the pictures in .shots/stage. */
import type { content } from '@game/content';
import type { KeeperLook, StageCreature, StageScene, StageTap } from '../apps/mobile/src/contracts/stage.ts';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';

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

async function show(game: Game, scene: StageScene): Promise<void> {
  await game.do((g, wanted) => g.scene(wanted), scene);
  expect(await game.do((g) => g.stage(40_000)), 'the scene should be ready').toBe(true);
}
/** Out for a walk, with a few footprints behind the keeper. */
async function stroll(game: Game): Promise<void> {
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.scene({ kind: 'globe', view: 'follow' });
    await g.walk(40, 20);
  });
  // a walk begins outside of the globe, and the camera flies in
  expect(await game.do((g) => g.stage(60_000, true)), 'the globe should be ready').toBe(true);
}
const keeperOf = (game: Game): Promise<KeeperLook> =>
  game.do((g) => {
    const { profile, wardrobe } = g.state().player;
    return { avatar: profile.avatar, equipped: wardrobe.equipped };
  });
const campfire = (keeper: KeeperLook): StageScene => ({ kind: 'campfire', friends: [friend('snoozle')], keeper });

for (const [name, scene] of Object.entries(SCENES))
  test(name, async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await show(game, scene);
    await game.picture(name, { languages: ['en'] });
  });

/**
 * Slow phones, and everybody with the battery saver, see the same scenes without bloom. What is soft must stay soft there: lay these pictures
 * beside the ones of the other tests. The engine once painted a dark edge around everything that lets something through.
 */
test('low: the Mist, petals, a campfire and a walk on a slow phone', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  const keeper = await keeperOf(game);
  await game.do((g) => g.quality('low'));
  await show(game, SCENES['encounter-mist']!);
  await game.picture('low-mist', { languages: ['en'] });
  await game.do((g) => g.weather('petals'));
  await show(game, SCENES['encounter-clear']!);
  await game.do((g) => g.stage(40_000, 2));
  await game.picture('low-petals', { languages: ['en'] });
  await game.do((g) => g.weather(null));
  await show(game, campfire(keeper));
  await game.picture('low-campfire', { languages: ['en'] });
  await stroll(game);
  await game.picture('low-walk', { languages: ['en'] });
});

/** Before the handshake the globe sleeps. This is what children see for the rest of the walk. */
test('globe-walk and globe-overview', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  await stroll(game);
  await game.picture('globe-walk', { languages: ['en'] });
  await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }));
  await game.page.waitForTimeout(2_500);
  await game.picture('globe-overview', { languages: ['en'] });
});

test('globe-water: the water of a town, and nobody at its edge', async ({ game }) => {
  await game.open({ age: 'adult', stage: true });
  await game.do(async (g) => {
    await g.place();
    g.run({ type: 'outing.start', together: false });
    // on the south bank with the river in front, where most of the others wait close by
    type Spot = { x: number; y: number };
    const { world } = g.stores;
    const { map } = world.getState();
    const water = (map?.water ?? []).map((ring) =>
      Array.from({ length: ring.length / 2 }, (_, i): Spot => ({ x: ring[i * 2]!, y: ring[i * 2 + 1]! })),
    );
    const wet = ({ x, y }: Spot): boolean =>
      water.some((ring) =>
        ring.reduce((odd, a, i) => {
          const b = ring[(i + 1) % ring.length]!;
          return a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
        }, false),
      );
    const seen = (at: Spot): number =>
      (map?.places ?? []).filter(({ pos }) => Math.hypot(pos.x - at.x, pos.y - at.y - 25) < 45).length;
    const [best] = water
      .flat()
      .filter(({ x, y }) => wet({ x, y: y + 5 }) && !wet({ x, y: y - 5 }) && !wet({ x, y: y - 24 }))
      .map(({ x, y }) => ({ x, y: y - 24 }))
      .sort((a, b) => seen(b) - seen(a) || a.x - b.x || a.y - b.y);
    if (!best) throw new Error('the town of the tests has no river');
    world.setState({ pos: best });
    await g.move('steps');
    // a few steps to the north, so that the eyes look over the water
    await g.walk(5, 0);
    g.scene({ kind: 'globe', view: 'follow' });
  });
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
  await game.page.waitForTimeout(2_500);
  await game.picture('globe-water', { languages: ['en'] });
});

test('showcase-keeper and campfire', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  const keeper = await keeperOf(game);
  await show(game, { kind: 'showcase', subject: { keeper } });
  await game.picture('showcase-keeper', { languages: ['en'] });
  await show(game, campfire(keeper));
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
interface Visit {
  friends: readonly string[];
  /** Species of the friend that we look at. */
  focus?: string;
  /** What a screen will lie on. The camera leaves it free. */
  covers?: { top: number; bottom: number };
}
/**
 * Friends move in, and the garden opens without a screen in front of it. Whoever has more than one friend has three dream pots, too: an empty
 * one, one with a seedling and one in bloom. All in one go: without a graphics card every question to the page waits for the next picture.
 */
async function garden(game: Game, visit: Visit): Promise<void> {
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
  const [there, awaited] = await game.do(
    async (g, { friends, focus, covers = { top: 127, bottom: 196 }, ms }) => {
      g.give(friends.map((speciesId) => ({ type: 'creature', speciesId })));
      if (friends.length > 1) {
        g.give([{ type: 'pot' }, { type: 'pot' }, { type: 'item', id: 'seed-small', qty: 2 }]);
        const [, growing, ready] = g.state().player.pots.map(({ id }) => id);
        for (const pot of [growing!, ready!]) g.run({ type: 'pot.plant', pot, item: 'seed-small' });
        // walking all these metres would take longer than this test
        g.stores.game.setState(({ player }) => ({
          player: {
            ...player,
            pots: player.pots.map((pot) =>
              pot.seed
                ? { ...pot, seed: { ...pot.seed, walked: pot.seed.meters * (pot.id === ready ? 1 : 0.5) } }
                : pot,
            ),
          },
        }));
      }
      const star = Object.values(g.state().player.creatures).find(({ speciesId }) => speciesId === focus);
      g.scene({ kind: 'garden', ...(star ? { focus: star.uid } : {}) }, covers);
      // a moment longer than everybody needs to arrive: then somebody waves, and letters rise from those who sleep
      return [await g.stage(ms, 1.5), g.awaited()] as const;
    },
    { ...visit, ms: 90_000 * PATIENCE },
  );
  expect(there, `everybody should be there, but these files are not: ${awaited.join()}`).toBe(true);
}
/** On a slow computer one size after the other: E2E_SIZES=tablet npm run e2e -- stage -g garden */
const LOOKS = (process.env.E2E_SIZES?.split(',') ?? ['phone', 'small', 'tablet']) as [Size, ...Size[]];
async function look(game: Game, name: string, [first, ...also] = LOOKS): Promise<void> {
  await game.page.setViewportSize(SIZES[first]);
  await game.picture(first === 'phone' ? name : `${name}.${first}`, { also, languages: ['en'] });
}

test.describe('garden', () => {
  // each of the friends is a file of its own
  test.setTimeout(170_000);
  // a small picture is painted fast, so they arrive sooner. look() makes it big
  test.use({ viewport: { width: 240, height: 360 } });

  test('garden by day', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await garden(game, { friends: FAMILY });
    await look(game, 'garden-day');
  });

  test('garden from close by: a friend that somebody looks at', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await garden(game, { friends: FAMILY.slice(0, 7), focus: 'mallowink' });
    for (const size of LOOKS) {
      await game.page.setViewportSize(SIZES[size]);
      // on every screen the camera finds another free side, and the friend needs a moment to turn its head
      await game.everythingOnStage({ longer: 0.6 });
      await look(game, 'garden-focus', [size]);
    }
  });

  test('garden at night', async ({ game }) => {
    await game.open({ age: 'kid', stage: true, at: '2026-05-25T21:00' });
    await garden(game, { friends: FAMILY });
    await look(game, 'garden-night');
  });

  test('garden of somebody who has just begun', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await garden(game, { friends: ['snoozle'] });
    await look(game, 'garden-first');
  });

  test('garden answers a finger: friends, pots, doors and the grass', async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do((g) => g.quality('low'));
    await garden(game, { friends: ['snoozle', 'mallowink'], covers: { top: 20, bottom: 40 } });

    const { pots, creatures } = (await game.state()).player;
    const wanted: Array<Partial<StageTap>> = [
      ...Object.keys(creatures).map((key) => ({ on: 'creature' as const, key })),
      ...pots.map(({ id }) => ({ on: 'pot' as const, id })),
      ...(['shop', 'wardrobe', 'photo'] as const).map((to) => ({ on: 'door' as const, to })),
      { on: 'ground' },
    ];
    // friends walk about: when one of them has just left, or stands in front of a door, all of it again
    await expect(async () => {
      const [things, before] = await game.do((g) => [g.touchables(), g.touched().length] as const);
      for (const tap of wanted) {
        const thing = things.find((one) => JSON.stringify(one.tap) === JSON.stringify(tap));
        // nobody ever stands in front of the pots
        await game.page.mouse.click(thing?.x ?? 120, thing?.y ?? 330);
      }
      await expect
        .poll(() => game.do((g, n) => g.touched().slice(n), before), { timeout: 10_000 * PATIENCE })
        .toMatchObject(wanted);
    }).toPass({ timeout: 90_000 * PATIENCE });
  });
});

/**
 * The snow globe in somebody's hands. Whoever looks for one second must know which globe it is: look at the pictures with the eyes of a child of five.
 * The files of a later globe need more than a minute, so only two of them are looked at every time. All of yours, in both lights:
 * E2E_GLOBES=snowdrift-lane,crumb-kingdom npm run e2e -- stage -g "little world"
 */
test.describe('the globe from outside', () => {
  // a small picture is painted fast, so everything arrives sooner. game.picture() makes it big
  test.use({ viewport: { width: 240, height: 360 } });
  const COVERS = { top: 90, bottom: 300 };
  type RealmId = (typeof content.realms)[number]['id'];
  const GLOBES = (process.env.E2E_GLOBES?.split(',') ?? ['cozy-hollow', 'hullabaloo-fair']) as RealmId[];

  /** Without the buttons that lie on it: a finger must reach everything. */
  const alone = async (game: Game): Promise<void> => {
    await game.open({ age: 'kid', stage: true });
    await game.page.addStyleTag({
      content: `body * { visibility: hidden !important }
        canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
    });
  };
  /** The friend of this family waits in front of the house until somebody walks. */
  const outside = async (game: Game, realm: RealmId, covers = COVERS): Promise<void> => {
    const [there, awaited] = await game.do(
      async (g, { realm, covers, ms }) => {
        const [first] = Object.keys(g.state().player.creatures);
        if (!first) g.give([{ type: 'creature', speciesId: 'snoozle' }]);
        g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
        // the things of the first globe are in the app, those of a later one travel when somebody is on the way to it
        await g.services.assets.ensure(realm).catch(() => undefined);
        g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }));
        g.scene({ kind: 'globe', view: 'overview' }, covers);
        return [await g.stage(ms, 1), g.awaited()] as const;
      },
      { realm, covers, ms: 80_000 * PATIENCE },
    );
    expect(there, `${realm} should be there, but these files are not: ${awaited.join()}`).toBe(true);
  };

  for (const realm of GLOBES)
    test(`the globe is a little world: ${realm}`, async ({ game }) => {
      test.setTimeout(240_000);
      await alone(game);
      await outside(game, realm);
      await look(game, `globe-${realm}-asleep`);
      await game.do((g) => g.run({ type: 'outing.start', together: true }));
      await look(game, `globe-${realm}-day`);
    });

  test('the globe answers a finger: its glass, its gate and whoever sleeps in front of the house', async ({ game }) => {
    test.setTimeout(180_000);
    await alone(game);
    await game.do((g) => g.quality('low'));
    await outside(game, 'cozy-hollow', { top: 20, bottom: 40 });
    const where = async (on: StageTap['on']) => {
      const thing = (await game.do((g) => g.touchables())).find(({ tap }) => tap.on === on);
      expect(thing, `something with the answer "${on}"`).toBeTruthy();
      return thing!;
    };
    const touch = async (on: StageTap['on']): Promise<void> => {
      const { x, y } = await where(on);
      await game.page.mouse.click(x, y);
      await expect.poll(async () => (await game.do((g) => g.touched())).at(-1)?.on, { timeout: 20_000 }).toBe(on);
    };
    // nobody walks here, so neither the keeper nor the streets answer
    const answers = (await game.do((g) => g.touchables())).map(({ tap }) => tap.on);
    expect(answers.sort()).toEqual(['creature', 'gate', 'home']);
    await touch('creature');
    await touch('home');
    const { sounds } = await game.do((g) => g.diary());
    expect(sounds).toContain('wind-chime');
    expect(sounds.some((sound) => sound.startsWith('voice-'))).toBe(true);

    // a finger turns the globe on its table, and everything in it answers where it stands now
    const before = await where('gate');
    await game.page.mouse.move(40, 120);
    await game.page.mouse.down();
    await game.page.mouse.move(200, 120, { steps: 8 });
    await game.page.mouse.up();
    await expect
      .poll(async () => Math.abs((await where('gate')).x - before.x), { timeout: 20_000 })
      .toBeGreaterThan(20);
    await look(game, 'globe-turned');
    await touch('gate');
  });

  test('a walk begins outside of the globe, and the camera flies through the glass', async ({ game }) => {
    test.setTimeout(240_000);
    await alone(game);
    await game.do(async (g) => {
      g.quality('low');
      await g.place();
    });
    await holdTime(game);
    await game.do((g) => {
      g.run({ type: 'outing.start', together: true });
      g.scene({ kind: 'globe', view: 'follow' }, { top: 20, bottom: 40 });
    });
    const flying = () => game.do((g) => g.awaited().includes('the way through the glass'));
    const answers = async (): Promise<string[]> => (await game.do((g) => g.touchables())).map(({ tap }) => tap.on);
    await expect(async () => {
      await pass(game, 0.2);
      expect(await game.do((g) => g.state().stageReady)).toBe(true);
    }).toPass({ timeout: 60_000 * PATIENCE });
    expect(await flying()).toBe(true);
    // for a moment everybody sees the whole globe
    expect(await answers()).not.toContain('keeper');
    await game.picture('globe-begins', { languages: ['en'] });
    await expect(async () => {
      await pass(game, 0.4);
      expect(await flying()).toBe(false);
    }).toPass({ timeout: 60_000 * PATIENCE });
    expect(await answers()).toContain('keeper');
    await game.picture('globe-begun', { languages: ['en'] });
  });
});
