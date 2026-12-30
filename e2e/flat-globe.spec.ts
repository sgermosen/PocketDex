/** The globe on a phone that cannot show the 3D picture: cut felt, seen from above. A finger finds everything on it that it finds on the other one. */
import type { StageTap } from '../apps/mobile/src/contracts/stage.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';

const ALL = { also: ['small', 'tablet'] as Array<keyof typeof SIZES>, languages: ['en'] as Array<'en' | 'es'> };

const flat = (game: Game) => game.page.getByTestId('flat-globe');
/** Who lives around a player is chosen by chance. Those have been met already: only who the test has called is there. */
async function onlyWhoWasCalled(game: Game): Promise<void> {
  await expect.poll(async () => (await game.state()).world.near.length).toBeGreaterThan(0);
  await game.do((g) => {
    const met = g
      .state()
      .world.near.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const claims = Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({ player: { ...player, claims: { ...player.claims, ...claims } } }));
  });
  await expect(game.page.getByTestId('flat-mist')).toHaveCount(0);
}
/** The things have no size of their own: they are drawn around their point. */
async function middleOf(game: Game, testId: string): Promise<{ x: number; y: number }> {
  const thing = game.page.getByTestId(testId).last();
  await expect(thing).toBeAttached();
  await game.settled();
  return thing.evaluate((node) => {
    const { x, y } = node.getBoundingClientRect();
    return { x, y };
  });
}
async function touch(game: Game, testId: string): Promise<void> {
  const { x, y } = await middleOf(game, testId);
  await game.page.mouse.click(x, y);
}
const touched = (game: Game): Promise<StageTap | undefined> => game.do((g) => g.touched().at(-1));
/** The painted ground needs a moment, and a picture of the test must not come before it. */
const painted = (game: Game): Promise<void> => game.settled(2_500);

async function walking(game: Game, town = false): Promise<void> {
  await game.do(async (g, place) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    if (place) await g.place(400);
    g.parent(false);
    g.give([{ type: 'creature', speciesId: 'snoozle' }]);
    g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
    g.run({ type: 'outing.start', together: true });
  }, town);
  // the screen switches the sensors by itself. Whoever is quicker on a slow machine is stopped again by its news from before the walk
  const sensors = async () => (await game.state()).world.sensors;
  await expect.poll(sensors).not.toBe('idle');
  await game.do((g) => g.move('steps'));
  await expect.poll(sensors).toBe('ok');
}

test('asleep it lies in the hand like a toy, and only the light of home is seen', async ({ game }) => {
  await game.open({ age: 'kid' });
  await expect(flat(game)).toBeVisible();
  await expect(game.page.getByTestId('flat-home')).toBeAttached();
  await expect(game.page.getByTestId('flat-gate')).toHaveCount(0);
  await painted(game);
  await game.picture('asleep', ALL);
  // the picture is silent: every word of it stands in the panels
  expect(await flat(game).getAttribute('aria-hidden')).toBe('true');
});

test('a creature says hello and a well opens under the finger, the same as with their buttons', async ({ game }) => {
  await game.open({ age: 'kid' });
  await walking(game);
  await game.do((g) => g.well());
  await onlyWhoWasCalled(game);
  await touch(game, 'flat-well');
  await expect(game.text('Look what came up!')).toBeVisible();
  expect(await touched(game)).toMatchObject({ on: 'well' });
  expect((await game.state()).player.outing?.wells).toBe(1);

  await game.do((g) => g.call('carrydoor'));
  await expect(game.page.getByTestId('flat-creature')).toHaveCount(1);
  await expect.poll(async () => (await game.state()).world.calm).toBe(true);
  await touch(game, 'flat-creature');
  expect(await touched(game)).toMatchObject({ on: 'creature' });
  await game.at('encounter');
  expect((await game.state()).player.encounter?.speciesId).toBe('carrydoor');
  // behind every other page there is nothing to draw
  await expect(flat(game)).toHaveCount(0);
});

test('the lantern asks about the way home, the own face about the way to walk, and the friend is there', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await walking(game);
  await onlyWhoWasCalled(game);
  await game.do((g) => g.walk(70, 45));
  await touch(game, 'flat-home');
  await expect(game.text(/Go home now/)).toBeVisible();
  await game.tap('Not now');
  await game.at('globe');
  const { x, y } = await middleOf(game, 'flat-keeper');
  await game.page.mouse.click(x, y);
  await game.at('ways');
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await game.settled();
  await game.page.mouse.click(x - 40, y + 30);
  await game.at('creature');
});

test('from the sofa a touch of the ground is the way there', async ({ game }) => {
  await game.open({ age: 'adult' });
  await walking(game, true);
  await game.tap('How shall we walk?');
  await game.tap(/^From the sofa/);
  await game.at('globe');
  await onlyWhoWasCalled(game);
  const { x, y } = await middleOf(game, 'flat-keeper');
  const before = (await game.state()).world.pos;
  // north-east: on this picture that is above, at the right
  await game.page.mouse.click(x + 95, y - 95);
  expect(await touched(game)).toMatchObject({ on: 'ground' });
  await expect.poll(async () => (await game.do((g) => g.stores.world.getState().route)).length).toBeGreaterThan(0);
  await game.settled(1_200);
  await game.picture('way', { languages: ['en'] });
  await expect
    .poll(async () => {
      const { pos } = (await game.state()).world;
      return Math.hypot(pos.x - before.x, pos.y - before.y);
    })
    .toBeGreaterThan(5);
});

test('the meadow, the town and the evening', async ({ game }) => {
  await game.open({ age: 'kid' });
  await walking(game);
  await game.do((g) => {
    g.call('carrydoor');
    g.well();
  });
  await game.do((g) => g.walk(60, 30));
  await painted(game);
  await game.picture('meadow', ALL);
  await game.do((g) => g.place(400));
  await game.do((g) => g.walk(90, 60));
  await painted(game);
  await game.picture('town', ALL);
  // the globe has moved: it lies in the hand once more, now with its own streets
  await game.do((g) => g.run({ type: 'outing.end' }));
  await painted(game);
  await game.picture('town-asleep', ALL);
});

test('under the snow somebody hides, and nobody says who', async ({ game }) => {
  await game.open({ age: 'kid' });
  await walking(game);
  await game.do((g) => {
    const id = 'snowdrift-lane';
    g.stores.game.setState(({ player }) => ({
      player: {
        ...player,
        realm: id,
        realms: { ...player.realms, [id]: { ...player.realms['cozy-hollow']!, unlocked: true } },
      },
    }));
  });
  await game.do((g) => g.walk(120, 20));
  const heaps = game.page.getByTestId('flat-heap');
  await expect.poll(() => heaps.count()).toBeGreaterThan(0);
  await painted(game);
  await game.picture('snow', ALL);
  const count = (await game.do((g) => g.touched())).length;
  const { x, y } = await middleOf(game, 'flat-heap');
  const { width, height } = SIZES.phone;
  // only when it lies where nothing covers it: a finger on snow finds the ground
  if (x > 0 && x < width && y > 150 && y < height - 330) {
    await game.page.mouse.click(x, y);
    const taps = await game.do((g) => g.touched());
    expect(taps.slice(count).some(({ on }) => on === 'creature')).toBe(false);
  }
});

test('eight globes, eight grounds', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await walking(game, true);
  const realms = await game.do((g) => g.stores.game.getState().content.realms.map(({ id }) => id));
  for (const realm of realms) {
    await game.do((g, id) => g.stores.game.setState(({ player }) => ({ player: { ...player, realm: id } })), realm);
    await painted(game);
    await game.picture(`ground-${realm}`, { languages: ['en'] });
  }
});

test('a broken picture is no picture: the painted sky and every button stay', async ({ game }) => {
  await game.open({ age: 'kid' });
  await walking(game, true);
  await expect(flat(game)).toBeVisible();
  // a road without a point is nothing to draw, and no reason to stumble
  await game.do((g) =>
    g.stores.world.setState(({ map }) => ({
      map: map && { ...map, roads: [...map.roads, { ...map.roads[0]!, p: [] }], parks: [...map.parks, []] },
    })),
  );
  await painted(game);
  await expect(flat(game)).toBeVisible();
  // and a map that makes no sense at all takes only the picture away
  await game.do((g) => {
    const { map } = g.stores.world.getState();
    g.stores.world.setState({ map: map && { ...map, roads: null as never } });
    setTimeout(() => g.stores.world.setState({ map }), 3_000);
  });
  await expect(flat(game)).toHaveCount(0);
  await expect(game.control('To the campfire')).toBeVisible();
  // the test gives the streets back, and with them the picture
  await expect(flat(game)).toBeVisible();
  await game.at('globe');
  // the phone notes what kind of mistake it was, and not one word of what stood in it
  const notes = game.trouble.splice(0).filter((line) => line.includes('Stumble'));
  expect(notes.length).toBeGreaterThan(0);
  for (const line of notes) expect(line).toMatch(/Stumble \w{5} in stage: Error: The flat globe broke: \w+$/);
});
