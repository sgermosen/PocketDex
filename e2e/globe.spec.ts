/** The globe: the screen that is open while people really walk. Everything here is done without the 3D picture. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const MINUTE = 60_000;

/**
 * Who lives around a player is chosen by chance, and whoever stands within reach is talked about before everything else.
 * Those have been met already here, so nobody is in the way of what the test wants to see.
 */
async function nobodyInReach(game: Game): Promise<void> {
  await expect.poll(async () => (await game.state()).world.sensors).toBe('ok');
  await game.do((g) => {
    const reach = g.state().world.near.filter(({ metres }) => metres <= 50);
    const met = reach.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const claims = Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({ player: { ...player, claims: { ...player.claims, ...claims } } }));
  });
}

test('from a sleeping globe through the door into the walk, and home again', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.at('globe');
  await game.picture('asleep', { also: ['small', 'tablet'] });

  await game.tap('Start our walk');
  await game.at('handshake');
  await game.hold(['Big thumb', 'Little thumb'], 2_600);
  await game.at('globe');
  await nobodyInReach(game);
  await expect(game.text(/The map is a picture, not a guide/)).toBeVisible();
  await game.picture('first-steps', { also: ['small'] });
  expect((await game.state()).world.sensors).toBe('ok');

  await game.do((g) => g.walk(60, 45));
  await expect(game.text('60 m')).toBeVisible();
  await expect(game.text(/The map is a picture, not a guide/)).toBeHidden();
  await game.picture('walking', { also: ['small', 'tablet'] });

  // looking at something else on the way does not stop the walk
  await game.do((g) => g.nav.push('gallery'));
  await game.do((g) => g.walk(40, 45));
  await game.do((g) => g.nav.back());
  await expect(game.text('100 m')).toBeVisible();

  await game.tap('To the campfire');
  await expect(game.text(/Go home now/)).toBeVisible();
  await game.tap('Not now');
  await game.at('globe');
  await game.tap('To the campfire');
  await game.tap('Home');
  await game.at('campfire');
  await game.tap('Home');
  await game.tap(/Good night, phone/);
  await game.at('globe');
  await expect(game.control('Start our walk')).toBeVisible();
  expect((await game.state()).world.sensors).toBe('idle');
});

test('says hello only to those who stand still', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.call('snoozle');
    await g.walk(60, 45);
  });
  const hello = game.control('Say hello');
  await expect(game.text(/First we stand still/)).toBeVisible();
  await expect(hello).toBeDisabled();
  await game.picture('stand-still');
  await expect(hello).toBeEnabled();
  await expect(game.text('Somebody is there')).toBeVisible();
  await game.picture('somebody', { also: ['small', 'tablet'] });
  const before = (await game.state()).player.light.current;
  await hello.click();
  const { player } = await game.state();
  expect(player.encounter?.phase).toBe('feel');
  expect(player.light.current).toBe(before - 1);
});

test('opens a well and shows what came up', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.well();
  });
  await expect(game.control('Open the well')).toBeVisible();
  await game.tap('Open the well');
  await expect(game.text('Look what came up!')).toBeVisible();
  await game.picture('well-gives');
  expect((await game.state()).player.outing?.wells).toBe(1);
});

test('walks from the sofa without touching the map', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: false });
  });
  await game.tap('How shall we walk?');
  await expect(game.text('Live map')).toBeVisible();
  await game.picture('ways', { also: ['small'] });
  await game.tap(/^From the sofa/);
  await nobodyInReach(game);
  const go = game.control(/Go there|Wander a little/);
  await expect(go).toBeVisible();
  await game.picture('sofa');
  await go.first().click();
  await expect
    .poll(async () => (await game.state()).player.outing?.meters ?? 0, { timeout: 20_000 })
    .toBeGreaterThan(5);
});

test('a phone that may not feel steps offers another way', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.permit('steps', 'denied');
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
  });
  await expect(game.text('I cannot feel your steps.')).toBeVisible();
  await game.picture('denied', { also: ['small'] });
  await game.tap('From the sofa');
  await expect(game.text('I cannot feel your steps.')).toBeHidden();
  expect((await game.state()).world).toMatchObject({ mode: 'stroll', sensors: 'ok' });
});

test('waits for somebody who is riding, and names the source of the map', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    await g.place();
    g.run({ type: 'outing.start', together: false });
    await g.move('gps');
    g.run({ type: 'flag', key: 'ui:mode', value: 0 });
  });
  await expect(game.page.getByLabel(/The live map is on/)).toBeVisible();
  await expect(game.text(/An invented town/)).toBeVisible();
  await game.do((g) => g.walk(200, 90, { speed: 9 }));
  await expect(game.text(/Never play while riding or driving/)).toBeVisible();
  await game.picture('too-fast', { also: ['small'] });
});

test('the evening comes, and a grown-up may give fifteen minutes more', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    g.grownUp('yes');
  });
  await game.do((g, ms) => g.passTime(ms), 22 * MINUTE);
  await game.picture('dusk', { languages: ['en'] });
  await game.do((g, ms) => g.passTime(ms), 4 * MINUTE);
  await expect(game.text(/Time to walk home/)).toBeVisible();
  await game.picture('sunset', { also: ['small', 'tablet'] });
  await game.tap('15 more minutes');
  await expect(game.text(/Time to walk home/)).toBeHidden();
  expect((await game.state()).player.outing).toMatchObject({ extended: true, sunset: false });
  // one yes for one thing: the child has the phone back, and the rooms of the grown-ups are closed
  expect((await game.state()).device.parentOpen).toBe(false);
  await game.do((g, ms) => g.passTime(ms), 16 * MINUTE);
  await expect(game.control('To the campfire').last()).toBeVisible();
  await expect(game.control('15 more minutes')).toHaveCount(0);
});

test('at night there is no walk, and nobody is left at a closed door', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-30T21:15' });
  await expect(game.text(/The globe is sleeping now/)).toBeVisible();
  await expect(game.control('Start our walk')).toHaveCount(0);
  await game.picture('night');
});
