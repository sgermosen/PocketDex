/** Two reasons to put the phone away: the moon covers the sun, and a battery that has to last until everybody is home. */
import type { Game } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';
import { listen } from './support/voice.ts';

/** Sentence 9 and sentence 7 of docs/legal/SAFETY_CONCEPT.md. */
const ECLIPSE = /Today the moon covers the sun/;
const BATTERY = /The battery is getting sleepy/;
/** Madrid in summer. In UTC the shadow touches the Earth from 7:30 to 12:45. */
const IN_THE_MIDDLE = '2027-08-02T10:00+02:00';

const note = (game: Game) => game.page.getByTestId('trouble-battery');
const sign = (game: Game) => game.page.getByTestId('sleepy-battery');
const bright = (game: Game) => game.do((g) => g.diary().awake.at(-1));

/** The handshake is behind them, and Wick has explained the map. */
const onTheWay = (game: Game) =>
  game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(60, 45);
  });

/** Steps are never quite as long as the way that was asked for. */
const walked = (game: Game, metres: number) =>
  expect.poll(async () => (await game.state()).player.outing?.meters ?? 0).toBeGreaterThan(metres);

const aboveTheShelf = async (game: Game, button: string): Promise<void> => {
  await game.settled();
  const lower = (await game.page.getByTestId(button).boundingBox())!;
  const shelf = (await game.page.getByTestId('tab-garden').boundingBox())!;
  expect(lower.y + lower.height, `${button} above the shelf`).toBeLessThanOrEqual(shelf.y);
};

/** What protects an eye stands there whole: nobody has to find out that a finger can pull it. */
const readToTheEnd = async (game: Game, words: RegExp): Promise<void> => {
  await game.settled();
  const hidden = await game.text(words).evaluate((line) => {
    let window = line.parentElement;
    while (window && !/auto|scroll/.test(getComputedStyle(window).overflowY)) window = window.parentElement;
    return window ? line.getBoundingClientRect().bottom - window.getBoundingClientRect().bottom : 0;
  });
  expect(hidden, 'points of the sentence below the edge').toBeLessThanOrEqual(2);
};

test('on the day of an eclipse no walk begins, everything else is open, and in the afternoon the globe wakes up', async ({
  game,
}) => {
  await game.open({ age: 'kid', at: IN_THE_MIDDLE, stage: true });
  await game.at('globe');
  await expect(game.text(ECLIPSE)).toBeVisible();
  await expect(game.control('Start our walk')).toHaveCount(0);
  await game.everythingOnStage();
  await game.picture('eclipse', { also: ['small', 'tablet'] });

  // whoever stands at the door already hears it there, before anybody holds two thumbs
  await game.do((g) => g.nav.push('handshake'));
  await game.at('handshake');
  await expect(game.text(ECLIPSE)).toBeVisible();
  await expect(game.control(/thumb/)).toHaveCount(0);
  await game.settled();
  await game.picture('eclipse-at-the-door', { also: ['small'] });
  await game.page.getByTestId('handshake-leave').click();
  await game.at('garden');
  for (const page of ['album', 'bag', 'saga'] as const) {
    await game.do((g, id) => g.nav.push(id), page);
    await game.at(page);
    await game.do((g) => g.nav.back());
  }

  await game.do((g) => g.nav.reset('globe'));
  await game.do((g) => g.setTime('2027-08-02T14:44+02:00'));
  await expect(game.text(ECLIPSE)).toBeVisible();
  await game.do((g) => g.setTime('2027-08-02T14:45+02:00'));
  await expect(game.control('Start our walk')).toBeVisible();
  await expect(game.text(ECLIPSE)).toHaveCount(0);
});

test('an eclipse that begins on the way sends everybody home, and nothing is lost', async ({ game }) => {
  await game.open({ age: 'kid', at: '2027-08-02T09:20+02:00' });
  await onTheWay(game);
  await walked(game, 55);
  await game.do((g) => g.passTime(8 * 60_000));
  await expect(game.text(ECLIPSE)).toHaveCount(0);
  await game.do((g) => g.passTime(3 * 60_000));
  await expect(game.text(ECLIPSE)).toBeVisible();
  await expect(game.text(/Time to walk home/)).toHaveCount(0);
  // no grown-up can make it longer
  await expect(game.page.getByTestId('more-daylight')).toHaveCount(0);
  await expect(game.text(/Good night/)).toHaveCount(0);
  await game.picture('eclipse-on-the-way', { also: ['small'] });
  await game.page.setViewportSize(SIZES.small);
  await aboveTheShelf(game, 'sunset-campfire');
  await game.page.setViewportSize(SIZES.phone);

  await game.do((g) => g.walk(40, 45));
  await walked(game, 90);
  await game.page.getByTestId('sunset-campfire').click();
  await game.at('campfire');
});

test('the camera stays closed, and nobody is asked for anything', async ({ game }) => {
  await game.open({ age: 'kid', at: IN_THE_MIDDLE, stage: true });
  await game.do((g) => g.room({ support: 'full' }));
  await expect(game.page.getByTestId('on-our-table')).toHaveCount(0);
  await game.do((g) => g.nav.push('gallery', { page: 'room' }));
  await game.page.getByTestId('room-enter').click();
  await expect(game.text(ECLIPSE)).toBeVisible();
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
  await expect(game.page.getByTestId('room-signs')).toHaveCount(0);
  // the note stays for six seconds, so the picture gets a fresh one
  await expect(game.text(ECLIPSE)).toHaveCount(0);
  await game.page.getByTestId('room-enter').click();
  await expect(game.text(ECLIPSE)).toBeVisible();
  await game.picture('camera-stays-closed', { languages: ['en'] });
});

test('a sleepy battery is said once on a walk, then it is a small sign, and a cable takes it away', async ({
  game,
}) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid', stage: true });
  await onTheWay(game);
  await walked(game, 55);
  await expect.poll(() => bright(game)).toBe(true);
  await game.do((g) => g.battery(0.16));
  await expect(note(game)).toHaveCount(0);
  await game.everythingOnStage();

  await game.do((g) => g.battery(0.1));
  await expect(note(game)).toContainText(BATTERY);
  await expect(sign(game)).toHaveCount(0);
  // the screen may go dark: the steps count in the pocket
  await expect.poll(() => bright(game)).toBe(false);
  await expect(sign(game)).toBeVisible({ timeout: 20_000 * PATIENCE });
  await expect(note(game)).toHaveCount(0);
  await expect(game.page.getByLabel(BATTERY)).toHaveCount(1);
  await game.picture('battery-sign', { also: ['small'] });

  // the walk goes on, and nobody hears it a second time: not from another page, not after a percent more, and not when the app comes back
  await game.do((g) => g.nav.push('bag'));
  await game.do((g) => g.battery(0.17));
  await game.do((g) => g.nav.back());
  await game.do((g) => g.walk(40, 45));
  await walked(game, 90);
  await expect(sign(game)).toBeVisible();
  await expect(note(game)).toHaveCount(0);
  await game.reopen();
  await game.do((g) => g.battery(0.1));
  await expect(sign(game)).toBeVisible();
  await expect(note(game)).toHaveCount(0);

  await game.do((g) => g.battery(0.1, true));
  await expect(sign(game)).toHaveCount(0);
  await expect.poll(() => bright(game)).toBe(true);
  // the next walk is another one
  await game.do((g) => {
    g.battery(0.1);
    g.run({ type: 'outing.end' });
    g.run({ type: 'outing.start', together: true });
  });
  await expect(note(game)).toBeVisible();
});

test('the sentence about the battery on both sizes, and a phone that does not know its battery', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  await onTheWay(game);
  await game.do((g) => g.battery(-1));
  await expect(note(game)).toHaveCount(0);
  await expect(sign(game)).toHaveCount(0);
  await game.everythingOnStage();
  // four pictures take longer than the sentence stays, so every one gets a walk of its own
  for (const [size, language] of [
    [null, 'en'],
    [null, 'es'],
    ['small', 'en'],
    ['small', 'es'],
  ] as const) {
    if (size) await game.page.setViewportSize({ width: 320, height: 568 });
    await game.do((g, locale) => {
      g.stores.device.getState().change({ locale });
      g.battery(0.1);
      g.run({ type: 'outing.end' });
      g.run({ type: 'outing.start', together: true });
      g.call('snoozle');
    }, language);
    await expect(note(game)).toBeVisible();
    // the sentence is long, the smallest phone is low, and the big button still stands above the shelf
    await aboveTheShelf(game, 'say-hello');
    await game.picture(size ? 'battery-small' : 'battery', { languages: [language] });
  }
});

test('with ten percent the door says it instead of asking about the weather, and stays open', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.battery(0.1));
  await game.tap('Start our walk');
  await game.at('handshake');
  await expect(game.text(BATTERY)).toBeVisible();
  await expect(game.text(/How is the weather/)).toHaveCount(0);
  await game.settled();
  await game.picture('battery-at-the-door', { also: ['small'] });
  await game.do((g) => g.battery(0.1, true));
  await expect(game.text(/How is the weather/)).toBeVisible();
  await game.do((g) => g.battery(0.1));
  await expect(game.text(BATTERY)).toBeVisible();
  await game.hold(['Big thumb', 'Little thumb'], () => game.at('globe'));
  expect((await game.state()).player.outing).not.toBeNull();
  await expect(note(game)).toBeVisible();
});

test('the moon reaches the sun while two people stand at the door, and goes on while they wait', async ({ game }) => {
  await game.open({ age: 'kid', at: '2027-08-02T09:29+02:00' });
  await game.do((g) => g.nav.push('handshake'));
  await game.at('handshake');
  await expect(game.control(/thumb/)).toHaveCount(2);
  // one thumb is there already, and nobody can lift it any more from a place that is gone
  await game.hold(['Big thumb'], async () => {
    await expect(game.text(/one warm thumb/)).toBeVisible();
    await game.do((g) => g.setTime('2027-08-02T09:30+02:00'));
    await expect(game.text(ECLIPSE)).toBeVisible();
  });
  await expect(game.control(/thumb/)).toHaveCount(0);
  await game.do((g) => g.setTime('2027-08-02T14:45+02:00'));
  await expect(game.control(/thumb/)).toHaveCount(2);
  for (const thumb of ['thumb-big', 'thumb-small'])
    await expect(game.page.getByTestId(thumb)).toHaveAttribute('aria-checked', 'false');
  await game.hold(['Big thumb', 'Little thumb'], () => game.at('globe'));
  expect((await game.state()).player.outing).not.toBeNull();
});

test('the largest letters, big buttons and calm pictures on the smallest phone: every sentence can be read, and the way on stays', async ({
  game,
}) => {
  test.setTimeout(150_000);
  const buttonIsWhole = async (mark: string): Promise<void> => {
    await game.settled();
    const { y, height } = (await game.page.getByTestId(mark).filter({ visible: true }).boundingBox())!;
    expect(y + height, `${mark} is on the screen`).toBeLessThanOrEqual(SIZES.small.height);
  };
  await game.open({ age: 'adult', at: IN_THE_MIDDLE, size: 'small', letters: 2 });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true, leftHanded: true }));
  await expect(game.text(ECLIPSE)).toBeVisible();
  // the garden stands on the shelf: the words need the room of its large button
  await expect(game.page.getByTestId('to-garden')).toHaveCount(0);
  await readToTheEnd(game, ECLIPSE);
  await game.picture('large-eclipse');
  await game.do((g) => g.nav.push('handshake'));
  await game.at('handshake');
  await buttonIsWhole('handshake-leave');
  await game.picture('large-eclipse-at-the-door');

  await game.do(async (g) => {
    g.nav.reset('globe');
    await g.setTime('2027-08-03T10:00+02:00');
    g.battery(0.1);
    g.nav.push('handshake');
  });
  await game.at('handshake');
  await buttonIsWhole('thumb-big');
  await game.picture('large-battery-at-the-door');
  await game.do((g) => g.nav.back());
  for (const tongue of ['en', 'es'] as const) {
    // the very first walk: Wick explains the map as well
    await game.do((g, locale) => {
      g.stores.device.getState().change({ locale });
      g.battery(0.1);
      if (g.state().player.outing) g.run({ type: 'outing.end' });
      g.run({ type: 'outing.start', together: true });
    }, tongue);
    await expect(note(game)).toBeVisible();
    await game.picture('large-battery-first-walk', { languages: [tongue] });
    await game.do((g) => {
      g.run({ type: 'flag', key: 'tip:map', value: 1 });
      g.run({ type: 'outing.end' });
      g.run({ type: 'outing.start', together: true });
      g.call('snoozle');
    });
    await expect(note(game)).toBeVisible();
    await expect(game.page.getByTestId('toast')).toHaveCount(0);
    await aboveTheShelf(game, 'say-hello');
    await game.picture('large-battery', { languages: [tongue] });
    await game.do((g) =>
      g.stores.game.setState(({ player }) => ({
        player: { ...player, flags: { ...player.flags, 'tip:map': 0 }, personal: [] },
      })),
    );
  }
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.stores.device.getState().change({ locale: 'en' });
    g.run({ type: 'outing.end' });
    await g.setTime('2028-01-26T12:59+01:00');
    g.run({ type: 'outing.start', together: true });
    await g.passTime(3 * 60_000);
  });
  await expect(game.text(ECLIPSE)).toBeVisible();
  await aboveTheShelf(game, 'sunset-campfire');
  await readToTheEnd(game, ECLIPSE);
  await game.picture('large-eclipse-on-the-way');
});

test('a child that drums on everything, and an ear instead of eyes', async ({ game }) => {
  const said = await listen(game);
  await game.open({ age: 'little', at: '2027-08-02T09:20+02:00', size: 'small' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await onTheWay(game);
  await walked(game, 55);
  await game.do((g) => g.battery(0.1));
  await expect(note(game)).toBeVisible();
  await expect(game.page.getByTestId('trouble-battery').locator('[aria-live=polite]')).toHaveCount(1);
  await game.do((g) => g.passTime(11 * 60_000));
  await expect(game.text(ECLIPSE)).toBeVisible();
  await expect.poll(async () => (await said()).filter((text) => text && ECLIPSE.test(text)).length).toBe(1);
  // the battery is not said on top of it, and stays a sign
  await expect(note(game)).toHaveCount(0);
  await expect(sign(game)).toBeVisible();
  await game.settled();
  const { x, y, width, height } = (await game.page.getByTestId('sunset-campfire').boundingBox())!;
  for (let i = 0; i < 6; i++) await game.page.mouse.click(x + width / 2, y + height / 2, { delay: 10 });
  await game.at('campfire');
  expect(await game.do((g) => g.nav.current)).toBe('campfire');
  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
  await expect(game.text(ECLIPSE)).toBeVisible();
});
