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
  expect(await game.do((g, ms) => g.stage(ms), 40_000 * PATIENCE), 'the scene should be ready').toBe(true);
}
/** Out for a walk, with a few footprints behind the keeper. */
async function stroll(game: Game): Promise<void> {
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    // what the screen wants: it knows its panels, and the keeper does not stand behind one of them
    g.scene(null);
    await g.walk(40, 20);
  });
  // a walk begins outside of the globe, and the camera flies in
  await game.everythingOnStage({ seconds: 60 });
}
/** The picture through half-closed eyes: red, green and blue of so many places, 0 to 255. */
async function colours(
  game: Game,
  [columns, rows]: readonly [number, number],
  clip?: { x: number; y: number; width: number; height: number },
): Promise<number[]> {
  const data = (await game.page.screenshot(clip ? { clip } : {})).toString('base64');
  return game.page.evaluate(
    async ([data, columns, rows]) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const paint = new OffscreenCanvas(columns, rows).getContext('2d')!;
      paint.imageSmoothingQuality = 'high';
      paint.drawImage(picture, 0, 0, columns, rows);
      return [...paint.getImageData(0, 0, columns, rows).data].filter((_, i) => i % 4 !== 3);
    },
    [data, columns, rows] as const,
  );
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
    // the camera comes in through the glass
    if (scene.kind === 'globe') await game.everythingOnStage({ seconds: 60 });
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
  await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }, { top: 160, bottom: 292 }));
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('globe-overview', { languages: ['en'] });
});

test('globe-water: the water of a town, and nobody at its edge', async ({ game }) => {
  test.setTimeout(170_000);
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
    g.scene(null);
  });
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('globe-water', { languages: ['en'] });
  // a cheap phone gets less than half of it. Streets, water and whoever waits there stay
  await game.do((g) => g.quality('low'));
  await game.do((g) => g.walk(12, 0));
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('low-water', { languages: ['en'] });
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
    // friends answer with their voice, things sound like every button, and all of it can be felt
    const answers = wanted.filter(({ on }) => on !== 'ground');
    const heard = answers.map(({ on }) => (on === 'creature' ? 'voice-happy' : 'ui-tap'));
    const now = () => game.do((g) => [g.touched(), g.diary().sounds, g.diary().haptics] as const);
    // friends walk about: when one of them has just left, or stands in front of a door, all of it again
    await expect(async () => {
      const things = await game.do((g) => g.touchables());
      const [touched, sounds, felt] = (await now()).map(({ length }) => length);
      for (const tap of wanted) {
        const thing = things.find((one) => JSON.stringify(one.tap) === JSON.stringify(tap));
        // nobody ever stands in front of the pots
        await game.page.mouse.click(thing?.x ?? 120, thing?.y ?? 330);
      }
      await expect
        .poll(async () => (await now())[0].slice(touched), { timeout: 10_000 * PATIENCE })
        .toMatchObject(wanted);
      const [, played, shaken] = await now();
      expect(played.slice(sounds)).toEqual(heard);
      expect(shaken.slice(felt)).toEqual(answers.map(() => 'soft'));
    }).toPass({ timeout: 90_000 * PATIENCE });

    // whoever listens hears the name of the friend from the screen: its voice would lie on it
    await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
    await expect(async () => {
      const friend = (await game.do((g) => g.touchables())).find(({ tap }) => tap.on === 'creature')!;
      const [{ length }] = await now();
      await game.page.mouse.click(friend.x, friend.y);
      await expect
        .poll(async () => (await now())[0].slice(length), { timeout: 10_000 * PATIENCE })
        .toMatchObject([{ on: 'creature' }]);
    }).toPass({ timeout: 40_000 * PATIENCE });
    expect((await now())[1].at(-1)).toBe('ui-tap');
  });

  /** Where everything is in the picture. In calm mode nobody walks about, so only the camera can change it. */
  const places = (game: Game) => game.do((g) => g.touchables().map(({ x, y }) => [x, y] as const));
  const furthest = (a: Awaited<ReturnType<typeof places>>, b: typeof a): number =>
    Math.max(...a.map(([x, y], i) => Math.hypot(x - (b[i]?.[0] ?? 0), y - (b[i]?.[1] ?? 0))));
  const calmGarden = async (game: Game, friends: readonly string[]): Promise<void> => {
    await game.do((g) => {
      g.quality('low');
      g.stores.device.getState().change({ calmMotion: true });
    });
    await garden(game, { friends, covers: { top: 20, bottom: 40 } });
  };

  test('garden that a finger has turned: it comes back, and every friend is seen from a side of its own', async ({
    game,
  }) => {
    await game.open({ age: 'kid', stage: true });
    await calmGarden(game, ['snoozle', 'mallowink']);
    const [one, other] = Object.keys((await game.state()).player.creatures) as [string, string];
    const lookAt = (focus: string) =>
      game.do(
        async (g, [focus, ms]) => {
          g.scene({ kind: 'garden', focus }, { top: 20, bottom: 40 });
          // the last finger wide of its way takes the calm camera three seconds
          await g.stage(ms, 3);
        },
        [focus, 40_000 * PATIENCE] as const,
      );
    const turn = async (): Promise<void> => {
      await game.page.mouse.move(200, 180);
      await game.page.mouse.down();
      await game.page.mouse.move(60, 180, { steps: 5 });
      await game.page.mouse.up();
    };

    const before = await places(game);
    await turn();
    await expect.poll(async () => furthest(before, await places(game))).toBeGreaterThan(30);
    await expect.poll(async () => furthest(before, await places(game)), { timeout: 40_000 * PATIENCE }).toBeLessThan(2);

    await lookAt(other);
    const straight = await places(game);
    await lookAt(one);
    await turn();
    await lookAt(other);
    expect(furthest(straight, await places(game))).toBeLessThan(2);

    // under its real screen: the small buttons lie right below their pots, or they are not there
    await game.page.setViewportSize(SIZES.small);
    await game.do((g) => {
      g.nav.reset('garden');
      g.scene(null);
    });
    const chip = (pot: number) => game.page.getByTestId(`pot-${pot}`).last();
    const besideTheirPots = async (): Promise<number> => {
      await game.everythingOnStage({ longer: 0.3 });
      const pots = await game.do((g) => g.touchables().filter(({ tap }) => tap.on === 'pot'));
      const aside = pots.map(async ({ tap, x }) => {
        const box = (await chip('id' in tap ? tap.id : 0).boundingBox())!;
        return Math.abs(box.x + box.width / 2 - x);
      });
      return Math.max(...(await Promise.all(aside)));
    };
    expect(await besideTheirPots()).toBeLessThan(24);
    await turn();
    await expect(chip(1)).toHaveCount(0);
    await expect(chip(1)).toHaveCount(1, { timeout: 40_000 * PATIENCE });
    expect(await besideTheirPots()).toBeLessThan(24);
  });

  /** The set looks at the clock every five seconds. */
  const at = (game: Game, time: string, seconds = 6) =>
    game.do(
      async (g, [time, ms, seconds]) => {
        await g.setTime(time);
        await g.stage(ms, seconds);
      },
      [time, 60_000 * PATIENCE, seconds] as const,
    );
  /** Another set, and then the garden once more: as if somebody had opened it just now. */
  const openAnew = (game: Game) =>
    game.do(async (g, ms) => {
      g.scene({ kind: 'showcase', subject: { creature: { key: 'one', speciesId: 'snoozle' } } });
      await g.stage(ms);
      g.scene({ kind: 'garden' }, { top: 20, bottom: 40 });
      await g.stage(ms, 1);
    }, 60_000 * PATIENCE);

  test('garden in which somebody stays until the night', async ({ game }) => {
    await game.open({ age: 'kid', stage: true, at: '2026-05-25T19:30' });
    await calmGarden(game, ['snoozle']);
    /** Red, green and blue of the lawn in front of the pots. */
    const lawn = () => colours(game, [1, 1], { x: 90, y: 325, width: 60, height: 20 });
    // the light needs a moment
    await at(game, '2026-05-25T20:30', 9);
    const grown = await lawn();
    await openAnew(game);
    // sand in the light of a blue moon looks like mud: the lawn wears blue as if it had been night from the beginning
    for (const [i, colour] of (await lawn()).entries()) expect(Math.abs(colour - grown[i]!)).toBeLessThan(10);
  });

  test('garden on the day after: nobody is sent away in front of a child, the next visit brings others', async ({
    game,
  }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do((g, friends) => {
      g.give(friends.map((speciesId) => ({ type: 'creature', speciesId })));
      // whoever belongs to the team is there every day, all others take turns
      g.run({ type: 'creature.team', uids: [] });
    }, FAMILY);
    await calmGarden(game, []);
    const guests = () =>
      game.do((g) =>
        g
          .touchables()
          .flatMap(({ tap }) => (tap.on === 'creature' ? [tap.key] : []))
          .sort(),
      );
    const rests = async () => (await game.state()).stageRests;

    const here = await guests();
    expect(here.length).toBeLessThan(FAMILY.length);
    await at(game, '2026-05-31T15:00');
    expect(await guests()).toEqual(here);
    // whoever looks into the album and comes back is there for another visit
    await game.do((g) => g.nav.reset('album'));
    await expect.poll(rests, { timeout: 20_000 * PATIENCE }).toBe(true);
    await game.do((g) => g.nav.reset('garden'));
    await expect.poll(rests, { timeout: 20_000 * PATIENCE }).toBe(false);
    await game.everythingOnStage({ longer: 2 });
    const invited = await guests();
    expect(invited).toHaveLength(here.length);
    await openAnew(game);
    expect(await guests()).toEqual(invited);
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

  /** Between the lightest and the darkest place of the picture, or of a part of it, 0 to 255. In thick mist there is next to nothing. */
  const contrast = async (game: Game, clip?: Parameters<typeof colours>[2]): Promise<number> => {
    const points = await colours(game, [12, 18], clip);
    const spread = [0, 1, 2].map((which) => {
      const those = points.filter((_, i) => i % 3 === which);
      return Math.max(...those) - Math.min(...those);
    });
    return Math.max(...spread);
  };

  for (const realm of GLOBES)
    test(`the globe is a little world: ${realm}`, async ({ game }) => {
      test.setTimeout(240_000);
      await alone(game);
      await outside(game, realm);
      await look(game, `globe-${realm}-asleep`);
      await game.do((g) => g.run({ type: 'outing.start', together: true }));
      // the light turns, and the lamps of the room come back with the colours of the day
      await game.everythingOnStage({ seconds: 60, longer: 4 });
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
      // look() has just changed the size of the window, and on a slow machine nothing was drawn since then
      await game.do((g, ms) => g.stage(ms, 0.2), 20_000 * PATIENCE);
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

  // for example on a new phone, when the friend comes from a later globe
  test('a friend whose model has not come yet sleeps in the house, and lies in front of it as soon as it is there', async ({
    game,
  }) => {
    test.setTimeout(180_000);
    const packs = '**/v1/assets/**';
    await game.page.route(packs, (route) => route.abort());
    await alone(game);
    await game.do((g) => {
      g.quality('low');
      g.give([{ type: 'creature', speciesId: 'readish' }]);
    });
    await outside(game, 'cozy-hollow', { top: 20, bottom: 40 });
    const answers = async (): Promise<string[]> =>
      (await game.do((g) => g.touchables())).map(({ tap }) => tap.on).sort();
    expect(await answers()).toEqual(['gate', 'home']);
    await game.page.unroute(packs);
    await game.do((g) => g.services.assets.ensure('dreamlight-library'));
    await expect.poll(answers, { timeout: 20_000 * PATIENCE }).toEqual(['creature', 'gate', 'home']);
  });

  test('the globe stands there as large as before when the map of the family comes, whatever its size is', async ({
    game,
  }) => {
    test.setTimeout(180_000);
    await alone(game);
    await game.do((g) => g.quality('low'));
    await outside(game, 'cozy-hollow', { top: 20, bottom: 40 });
    await holdTime(game);
    const places = async () =>
      new Map((await game.do((g) => g.touchables())).map(({ tap, x, y }) => [tap.on, { x, y }] as const));
    const before = await places();
    expect([...before.keys()].sort()).toEqual(['creature', 'gate', 'home']);
    for (const metres of [400, 1600]) {
      await game.do((g, metres) => g.place(metres), metres);
      await pass(game, 0.2);
      const now = await places();
      for (const [on, { x, y }] of before) {
        const { x: atX = 0, y: atY = 0 } = now.get(on) ?? {};
        expect(Math.hypot(atX - x, atY - y), `${on}, in a globe of ${metres} m`).toBeLessThan(5);
      }
    }
  });

  test('the light of the day stays until the next one has arrived', async ({ game }) => {
    test.setTimeout(180_000);
    await alone(game);
    await game.do((g) => {
      g.quality('low');
      g.run({ type: 'outing.start', together: true });
    });
    await outside(game, 'cozy-hollow', { top: 20, bottom: 40 });
    /** Of the globe on its table, 0 to 255. */
    const brightness = async (): Promise<number> => {
      const points = await colours(game, [6, 6], { x: 40, y: 90, width: 160, height: 190 });
      return points.reduce((sum, one) => sum + one, 0) / points.length;
    };
    const before = await brightness();
    // a tired machine: the engine waits long for everything that it is given from now on
    await game.page.evaluate(() => {
      const { fetch } = window;
      window.fetch = async (...asked) => {
        if (String(asked[0]).startsWith('blob:')) await new Promise((done) => setTimeout(done, 6_000));
        return fetch(...asked);
      };
    });
    await game.do((g) =>
      g.stores.game.setState(({ player }) => {
        const outing = player!.outing!;
        return { player: { ...player!, outing: { ...outing, activeMs: outing.daylightMs / 6 } } };
      }),
    );
    const seen: number[] = [];
    for (let i = 0; i < 8; i++) {
      await game.page.waitForTimeout(400);
      seen.push(await brightness());
    }
    expect(Math.min(...seen), [before, ...seen].map(Math.round).join()).toBeGreaterThan(before * 0.9);
  });

  test('for calm eyes nothing flies: mist covers everything, also what shines, before the globe turns into the streets', async ({
    game,
  }) => {
    test.setTimeout(240_000);
    await alone(game);
    await game.do((g) => {
      // only from here on lit windows and lamps have a glow around them
      g.quality('normal');
      g.stores.device.getState().change({ calmMotion: true });
    });
    // while it sleeps, its glass and the lamps of the room shine brightest
    await outside(game, 'cozy-hollow', { top: 20, bottom: 40 });
    await holdTime(game);
    await game.do((g) => {
      g.run({ type: 'outing.start', together: true });
      g.scene({ kind: 'globe', view: 'follow' }, { top: 20, bottom: 40 });
    });
    const inTheStreets = () => game.do((g) => g.touchables().some(({ tap }) => tap.on === 'keeper'));
    const seen = [await contrast(game)];
    for (let i = 0; i < 120 && !(await inTheStreets()); i++) {
      await pass(game, 0.08);
      seen.push(await contrast(game));
    }
    expect(seen[0]).toBeGreaterThan(60);
    // the last picture of the globe and the first one of the streets
    expect(Math.max(...seen.slice(-2)), seen.map(Math.round).join()).toBeLessThan(6);
    await pass(game, 1.2);
    expect(await contrast(game)).toBeGreaterThan(60);
  });

  test('a walk begins outside of the globe, and the camera flies through the glass', async ({ game }) => {
    test.setTimeout(240_000);
    /** Two fingers draw together: whoever may do that sees more of the place. */
    const pinch = async (): Promise<void> => {
      const hand = await game.page.context().newCDPSession(game.page);
      const fingers = (apart: number) => [-1, 1].map((side, id) => ({ x: 120 + side * apart, y: 180, id }));
      await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(100).slice(0, 1) });
      await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(100) });
      for (let apart = 90; apart >= 20; apart -= 10) {
        await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(apart) });
        await game.page.waitForTimeout(16);
      }
      await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await hand.detach();
      await pass(game, 1);
    };
    /** From the keeper to the gate, in points on the screen. */
    const toTheGate = async (): Promise<number> => {
      const spots = await game.do((g) => g.touchables());
      const [keeper, gate] = (['keeper', 'gate'] as const).map((on) => spots.find(({ tap }) => tap.on === on)!);
      return Math.hypot(keeper!.x - gate!.x, keeper!.y - gate!.y);
    };
    await alone(game);
    await game.do(async (g) => {
      g.quality('low');
      // no other glass darkens the picture as much
      g.give([{ type: 'cosmetic', id: 'globe-starry' }]);
      g.run({ type: 'wardrobe.equip', slot: 'globe', id: 'globe-starry' });
      await g.place();
    });
    await holdTime(game);
    await game.do((g) => {
      g.run({ type: 'outing.start', together: true });
      g.scene({ kind: 'globe', view: 'follow' }, { top: 20, bottom: 40 });
    });
    const flying = () => game.do((g) => g.awaited().includes('the way through the glass'));
    const answers = async (): Promise<string[]> => (await game.do((g) => g.touchables())).map(({ tap }) => tap.on);
    // the globe that sleeps here is ready before the walk has reached the stage
    await expect(async () => {
      await pass(game, 0.1);
      expect(await flying()).toBe(true);
      expect(await game.do((g) => g.state().stageReady)).toBe(true);
    }).toPass({ timeout: 60_000 * PATIENCE });
    // for a moment everybody sees the whole globe
    expect(await answers()).not.toContain('keeper');
    await game.picture('globe-begins', { languages: ['en'] });
    // they would pull the camera out of the mist in which it turns, and nobody has asked for the way back afterwards
    await pinch();
    expect(await flying()).toBe(true);
    /** What lies close to the camera goes last into the mist. The stars that fly by on the way are above it. */
    const ground = { x: 0, y: 180, width: 240, height: 180 };
    const seen: number[] = [];
    for (let i = 0; i < 300 && (await flying()); i++) {
      await pass(game, 0.08);
      seen.push(await contrast(game, ground));
    }
    expect(await flying()).toBe(false);
    // in the middle of the way there is nothing but mist: no world that turns into the other one, and no dark glass
    expect(Math.min(...seen), seen.map(Math.round).join()).toBeLessThan(5);
    expect(await answers()).toContain('keeper');
    await game.picture('globe-begun', { languages: ['en'] });
    const arrived = await toTheGate();
    await pinch();
    expect(await toTheGate()).toBeLessThan(arrived * 0.8);
  });
});
