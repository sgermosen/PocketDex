/** A whole walk from the handshake to the good night, with everything that can happen on the way. */
import { homeIsTheBiggest, turnCard, walkToTheFire } from './support/campfire.ts';
import { largeLetters, winterEvening } from './support/evening.ts';
import { expect, SIZES, test } from './support/game.ts';

const BOTH = ['Big thumb', 'Little thumb'];

test('two thumbs wake the lantern after three heartbeats', async ({ game }) => {
  await game.open({ age: 'little' });
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/Two thumbs, please/)).toBeVisible();
  await game.picture('handshake', { also: ['small', 'tablet'] });

  // the grown-up has switched on that nobody of this age walks alone
  await expect(game.control('I walk alone today')).toHaveCount(0);

  await game.hold(['Little thumb'], 300);
  await game.hold(BOTH, 700);
  await expect(game.text(/It takes three heartbeats/)).toBeVisible();
  expect((await game.state()).player.outing).toBeNull();

  await game.hold(BOTH, () => expect(game.text(/I’m awake/)).toBeVisible());
  const { player } = await game.state();
  expect(player.outing).toMatchObject({ together: true, meters: 0 });
  expect(
    (await game.do((g) => g.diary())).haptics.filter((kind) => kind === 'heartbeat').length,
  ).toBeGreaterThanOrEqual(3);
});

test('big buttons: one touch for each thumb is enough', async ({ game }) => {
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, leftHanded: true }));
  await game.do((g) => g.nav.push('handshake'));
  await game.tap('Big thumb');
  await expect(game.text(/one warm thumb/)).toBeVisible();
  await game.picture('handshake-one-thumb', { languages: ['es'] });
  await game.tap('Little thumb');
  await expect(game.text(/I’m awake/)).toBeVisible({ timeout: 6_000 });
});

test.describe('with a mouse', () => {
  test.use({ hasTouch: false });
  test('one click puts a thumb down, the next one lifts it', async ({ game }) => {
    await game.open({ age: 'little' });
    await game.do((g) => g.nav.push('handshake'));
    const [big, little] = BOTH.map((name) => game.control(name));
    await big!.click();
    await expect(big!).toBeChecked();
    await big!.click();
    await expect(big!).not.toBeChecked();
    await big!.click();
    await little!.click();
    await expect(game.text(/I’m awake/)).toBeVisible({ timeout: 6_000 });
  });
});

test('older ones may walk alone', async ({ game }) => {
  await game.open({ age: 'tween' });
  await game.do((g) => g.nav.push('handshake'));
  await game.tap('I walk alone today');
  await expect(game.text(/Just you and me/)).toBeVisible();
  expect((await game.state()).player.outing).toMatchObject({ together: false });
  // the door opens by itself
  await game.at('globe');
});

test('at night the globe sleeps, and Wick says so', async ({ game }) => {
  await game.open({ age: 'tween', at: '2026-05-30T23:30' });
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/The globe is sleeping now/).last()).toBeVisible();
  await expect(game.control('I walk alone today')).toHaveCount(0);
  await game.picture('handshake-night');
});

test('the campfire tells the day, and its biggest button is Home', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(320, 45);
    g.befriend('snoozle', { prismatic: true });
    await g.walk(23, 18);
    // straight to the fire: the last steps still count
    g.nav.push('campfire');
  });
  await expect(game.text('Our steps')).toBeVisible();
  // without the 3D picture they sit around a painted fire
  await expect(game.page.getByTestId('painted-fire').getByLabel('Dozibel', { exact: true })).toBeVisible();
  await game.page.waitForTimeout(1_500);
  await game.picture('campfire-steps', { also: ['small', 'tablet'] });
  await homeIsTheBiggest(game);
  await game.tap('Next');
  await expect(game.text('Dozibel')).toBeVisible();
  await game.picture('campfire-friends');
  await homeIsTheBiggest(game);
  await game.tap('Next');
  await expect(game.text('Tell each other')).toBeVisible();
  await game.picture('campfire-talk', { also: ['small'] });
  await homeIsTheBiggest(game);
  await game.tap('We talked about it');
  await expect(game.text(/Dozibel heard every word/)).toBeVisible();
  await game.tap('Next');
  await game.picture('campfire-thanks');
  await homeIsTheBiggest(game);

  const { player, world } = await game.state();
  expect(world.sensors).toBe('idle');
  expect(player.stats.meters).toBeGreaterThan(338);
  expect(player.outing).toBeNull();
  expect(player.album['snoozle']?.talked).toBe(true);
  expect(player.trail.outings).toBe(1);

  await game.tap('Home');
  await expect(game.control(/Good night, phone/)).toBeVisible();
  await game.page.waitForTimeout(1_300);
  await game.picture('good-night');
});

test('Home stays the biggest button for eyes that need large letters', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await walkToTheFire(game, 'snoozle');
  await turnCard(game);
  await turnCard(game);
  await expect(game.control('We talked about it')).toBeVisible();
  await largeLetters(game);
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
    await homeIsTheBiggest(game);
  }
});

test('whose day is over hears it before the thumbs are down', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({
      player: { ...player, day: { ...player.day, activeMs: 24 * 3_600_000 } },
    })),
  );
  await expect(game.text(/That was a full day/)).toBeVisible();
  await expect(game.control('Start our walk')).toHaveCount(0);
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/Time for the campfire/)).toHaveCount(0);
  await expect(game.text(/That was a full day/).last()).toBeVisible();
  await game.picture('full-day');
});

test('a small walk without anybody is fine too', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.run({ type: 'outing.start', together: false }));
  await game.do((g) => g.nav.push('campfire'));
  await expect(game.text(/little walk today/)).toBeVisible();
  await game.tap('Next');
  await expect(game.text(/Nobody peeked out/)).toBeVisible();
  await game.picture('campfire-nobody');
  await game.tap('Next');
  // whoever has walked alone has nobody here to tell it to
  await expect(game.text('To tell at home')).toBeVisible();
});

test('at the door a grown-up hears when the sun goes down before everybody is home', async ({ game }) => {
  await winterEvening(game);
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/The sun goes down soon. A short round today/)).toBeVisible();
  await expect(game.text(/How is the weather/)).toHaveCount(0);
  await game.picture('handshake-evening', { also: ['small'] });

  // the door stays open, and the weather is asked on the next walk of this week. The server cannot see the difference
  await game.hold(BOTH, () => game.at('globe'));
  expect((await game.state()).player.flags['tip:weather']).toBeGreaterThan(0);
  await game.do(async (g) => {
    g.run({ type: 'outing.end' });
    await g.setTime('2027-01-19T15:00');
    g.nav.reset('globe');
    g.nav.push('handshake');
  });
  await expect(game.text(/How is the weather/)).toBeVisible();
  await expect(game.text(/The sun goes down soon/)).toHaveCount(0);
});

test('after sunset the door says what to take along', async ({ game }) => {
  await winterEvening(game, '2027-01-18T17:20');
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/The sun is asleep/)).toBeVisible();
  await game.picture('handshake-dark', { also: ['small'] });
  await game.page.setViewportSize(SIZES.small);
  await largeLetters(game);
  await game.picture('handshake-dark-large-letters', { languages: ['en'] });
  await game.hold(BOTH, () => expect(game.text(/I’m awake/)).toBeVisible());
});

test('in summer the door asks about the weather, at the same hour', async ({ game }) => {
  await winterEvening(game, '2027-06-18T16:35');
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/How is the weather/)).toBeVisible();
  await expect(game.text(/The sun goes down soon|The sun is asleep/)).toHaveCount(0);
});
