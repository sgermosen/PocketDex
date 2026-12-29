/** A whole walk from the handshake to the good night, with everything that can happen on the way. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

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

  await game.hold(BOTH, 2_300);
  await expect(game.text(/I’m awake/)).toBeVisible();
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
  await game.page.waitForTimeout(1_500);
  await game.picture('campfire-steps', { also: ['small', 'tablet'] });
  await homeIsTheBiggest(game);
  await game.tap('Next');
  await expect(game.text('Snoozle')).toBeVisible();
  await game.picture('campfire-friends');
  await homeIsTheBiggest(game);
  await game.tap('Next');
  await game.picture('campfire-talk', { also: ['small'] });
  await homeIsTheBiggest(game);
  await game.tap('We talked about it');
  await expect(game.text(/Snoozle heard every word/)).toBeVisible();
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

/** The charter: home is the biggest button at the campfire, on every card, also on the smallest phone. */
async function homeIsTheBiggest(game: Game): Promise<void> {
  const before = game.page.viewportSize()!;
  for (const size of [before, { width: 320, height: 568 }]) {
    await game.page.setViewportSize(size);
    await game.page.waitForTimeout(250);
    const areas = await game.page.getByRole('button').evaluateAll((all) =>
      all
        .map((one) => ({ name: one.getAttribute('aria-label') ?? '', box: one.getBoundingClientRect() }))
        .filter(({ box }) => box.right > 0 && box.left < innerWidth && box.width > 0)
        .map(({ name, box }) => ({ name, area: Math.round(box.width * box.height) }))
        .sort((a, b) => b.area - a.area),
    );
    expect(areas[0]?.name, JSON.stringify(areas.slice(0, 3))).toBe('Home');
  }
  await game.page.setViewportSize(before);
}

test('a small walk without anybody is fine too', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.run({ type: 'outing.start', together: false }));
  await game.do((g) => g.nav.push('campfire'));
  await expect(game.text(/little walk today/)).toBeVisible();
  await game.tap('Next');
  await expect(game.text(/Nobody peeked out/)).toBeVisible();
  await game.picture('campfire-nobody');
});
