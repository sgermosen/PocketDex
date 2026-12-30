/** The real room: everything that is asked before it opens, everybody who stands in it, and the way back. The room is painted, the engine is real. */
import { content } from '@game/content';
import { ELEMENTS, effectOn } from '@game/core';
import type { PretendRoom } from '../apps/mobile/src/services/harness/room.ts';
import { largeLetters } from './support/evening.ts';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';
import { drawRibbon, goOn, stopTime } from './support/meet.ts';
import { listen } from './support/voice.ts';

const dialog = (game: Game) => game.page.getByTestId('dialog');
const yes = (game: Game) => game.page.getByTestId('dialog-yes');
const signs = (game: Game) => game.page.getByTestId('room-signs');
const enter = (game: Game) => game.page.getByTestId('room-enter');
const SAFETY = 'Look around you first';

/** The questions do not need to wait until the picture behind them is painted. */
async function openQuickly(game: Game, page: string, around: Partial<PretendRoom> = {}): Promise<void> {
  await game.open({ age: 'kid', stage: true });
  await game.do((g, change) => g.room({ support: 'full', ...change }), around);
  await game.do((g, wanted) => g.nav.push('gallery', { page: wanted }), page);
  await expect(enter(game)).toBeVisible();
}
async function open(game: Game, page: 'room' | 'room/photo', around: Partial<PretendRoom> = {}): Promise<void> {
  await openQuickly(game, page, around);
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
}
/** Through the safety sentences into the room. */
async function goIn(game: Game, whole = true): Promise<void> {
  await enter(game).click();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  await yes(game).click();
  await expect(signs(game)).toBeVisible();
  // the curtain, the other engine, and the models once more
  await game.page.waitForTimeout(1_200);
  expect(await game.do((g, longer) => g.stage(40_000, longer), whole && 1)).toBe(true);
}
const says = (game: Game, line: string | RegExp) =>
  expect(signs(game).getByText(line)).toBeVisible({ timeout: 25_000 * PATIENCE });
/** Another app lies in front, as Google's own question does. */
const away = (game: Game, hidden: boolean) =>
  game.page.evaluate((gone) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (gone ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
/** 0 = black, 255 = white: the darkest of 144 soft pieces of this part of the screen. */
async function darkest(game: Game, clip: { x: number; y: number; width: number; height: number }): Promise<number> {
  const png = (await game.page.screenshot({ clip })).toString('base64');
  return game.page.evaluate(async (text) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${text}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 12;
    const pen = canvas.getContext('2d')!;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, 0, 0, 12, 12);
    const { data } = pen.getImageData(0, 0, 12, 12);
    let least = 255;
    for (let i = 0; i < data.length; i += 4)
      least = Math.min(least, 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
    return least;
  }, png);
}

test('a friend in the Mist stands on the carpet, and the Mist goes', async ({ game }) => {
  test.setTimeout(240_000);
  await open(game, 'room', { floor: false, table: false });
  await enter(game).click();
  await expect(dialog(game)).toBeVisible();
  await game.picture('safety', { languages: ['en'] });
  await yes(game).click();
  await says(game, 'Look at the floor');
  await game.picture('searching', { also: ['small'] });

  await game.do((g) => g.room({ floor: true }));
  await says(game, 'Tap the floor');
  expect(await game.do((g) => g.stage(40_000, 2))).toBe(true);
  await game.picture('mist');
  // three touches: the picture changes, the curtain stays open
  for (let i = 0; i < 2; i++) await game.page.getByTestId('room-mist').click();
  await game.page.waitForTimeout(4_000);
  await game.picture('less-mist', { languages: ['en'] });
  await game.do((g) => g.cue({ cue: 'trueColours', tint: ['#7f8ad6', '#f6b93b'] }));
  await game.page.waitForTimeout(1_600);
  await game.picture('true-colours-come', { languages: ['en'] });
  await game.page.waitForTimeout(3_600);
  await game.picture('true-colours-here', { languages: ['en'] });
  for (let i = 0; i < 2; i++) await game.page.getByTestId('room-mist').click();
  await game.page.waitForTimeout(7_000);
  await game.picture('true-colours');
  await game.do((g) => g.room({ light: 90 }));
  await game.page.waitForTimeout(4_000);
  await game.picture('evening', { languages: ['en'] });

  // a finger on the friend, in the air: it hops, and the screen hears about it
  const { width, height } = game.page.viewportSize()!;
  await game.page.mouse.click(width / 2, height * 0.32);
  await expect.poll(() => game.do((g) => g.touched().at(-1))).toEqual({ on: 'creature', key: 'snoozle' });

  // a finger on the floor beside it: it comes over, and after that it goes home
  await game.page.mouse.click(width * 0.78, height * 0.66);
  await game.page.waitForTimeout(5_000);
  await game.picture('called-over', { languages: ['en'] });
  await game.do((g) => g.cue({ cue: 'leave', key: 'snoozle' }));
  await game.page.waitForTimeout(1_800);
  await game.picture('goes-home', { languages: ['en'] });

  await game.page.getByTestId('room-leave').click();
  await expect(enter(game)).toBeVisible();
  await game.page.waitForTimeout(1_500);
  const back = await game.do((g, ms) => g.stage(ms, 1), 40_000 * PATIENCE);
  expect(back, `everything is there again, except ${await game.do((g) => g.awaited().join(', '))}`).toBe(true);
  await game.picture('back', { languages: ['en'] });
});

test('three friends for a photo', async ({ game }) => {
  test.setTimeout(180_000);
  await open(game, 'room/photo');
  // with the shadows that most phones can do
  await game.do((g) => g.quality('high'));
  await goIn(game);
  await game.page.waitForTimeout(3_000);
  await game.picture('three');
  await game.page.getByTestId('room-confetti').click();
  await game.page.getByTestId('room-many').click();
  await game.page.waitForTimeout(3_000);
  await game.picture('one', { languages: ['en'] });
});

test('Wick says what is wrong, and shaky feet close the camera', async ({ game }) => {
  test.setTimeout(240_000);
  await open(game, 'room', { floor: false, table: false });
  await goIn(game);
  for (const [sight, line] of [
    ['fast', 'getting dizzy'],
    ['bare', 'a patterned floor'],
    ['dark', 'too dark for my eyes'],
  ] as const) {
    await game.do((g, now) => g.room({ sight: now }), sight);
    await says(game, line);
    await game.picture(`sign-${sight}`);
  }
  await game.do((g) => g.room({ sight: 'good' }));
  await says(game, 'I cannot find a floor');
  await game.picture('sign-nothing', { also: ['small'] });

  await game.do((g) => g.room({ floor: true }));
  await says(game, 'Tap the floor');
  await game.do((g) => g.room({ sight: 'none' }));
  await says(game, 'Where are we?');
  await game.picture('sign-lost');
  await game.do((g) => g.room({ sight: 'good' }));
  await game.do((g) => g.stores.world.setState({ calm: false }));
  await says(game, 'First we stand still');
  await game.picture('sign-stand');

  await game.do((g) => g.stores.world.setState({ tooFast: true }));
  await expect(signs(game)).toBeHidden();
  await expect(game.text('Never play while riding or driving')).toBeVisible();
  await game.page.screenshot({ path: '.shots/room/closed-fast.png' });
  // and nobody comes in like this
  await enter(game).click();
  await expect(dialog(game)).toBeHidden();
  await expect(signs(game)).toBeHidden();
});

test('the camera is explained once, asked for once, and nobody loses anything without it', async ({ game }) => {
  test.setTimeout(150_000);
  await openQuickly(game, 'room');
  await game.do((g) => g.permit('camera', 'unasked'));
  await enter(game).click();
  await expect(dialog(game).getByText('May I look through the camera?')).toBeVisible();
  await expect(game.page.getByTestId('dialog-no')).toBeHidden();
  await game.picture('camera', { languages: ['en'] });

  await game.do((g) => g.permit('camera', 'denied'));
  await yes(game).click();
  await expect(dialog(game)).toBeHidden();
  await expect(signs(game)).toBeHidden();

  await enter(game).click();
  await expect(dialog(game).getByText('The camera is switched off')).toBeVisible();
  await game.picture('camera-refused', { languages: ['en'] });
  // a child does not come to the settings of the phone
  await game.do((g) => g.grownUp('no'));
  await yes(game).click();
  await expect(dialog(game)).toBeHidden();
  expect(await game.do((g) => g.diary().opened)).toEqual([]);
  await game.do((g) => g.grownUp('yes'));
  await enter(game).click();
  await yes(game).click();
  await expect.poll(() => game.do((g) => g.diary().opened)).toEqual(['settings']);
  expect(await game.do((g) => g.state().device.parentOpen), 'the door of the grown-ups is closed again').toBe(false);
});

/** A question keeps the language in which it was asked, so it is asked again. */
test('the same questions in Spanish', async ({ game }) => {
  test.setTimeout(150_000);
  await openQuickly(game, 'room', { phone: 'android' });
  await game.do((g) => {
    g.stores.device.getState().change({ locale: 'es' });
    g.grownUp('yes');
    g.permit('camera', 'denied');
  });
  await enter(game).click();
  await expect(dialog(game).getByText('La cámara está')).toBeVisible();
  await game.picture('camera-refused', { languages: ['es'] });
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();
  await game.do((g) => g.permit('camera', 'unasked'));
  await enter(game).click();
  await expect(dialog(game).getByText('¿Puedo mirar por la cámara?')).toBeVisible();
  await game.picture('camera', { languages: ['es'] });
  await game.do((g) => g.permit('camera', 'granted'));
  await yes(game).click();
  await expect(dialog(game).getByText('aquí ayuda Google')).toBeVisible();
  await game.picture('google', { languages: ['es'], also: ['small'] });
  await yes(game).click();
  await expect(dialog(game).getByText('Primero miramos alrededor')).toBeVisible();
  await game.picture('safety', { languages: ['es'], also: ['small'] });
});

test('Android: a grown-up reads once what Google does here', async ({ game }) => {
  test.setTimeout(150_000);
  await openQuickly(game, 'room', { phone: 'android' });
  await game.do((g) => g.grownUp('yes'));
  await enter(game).click();
  await expect(dialog(game).getByText('Google helps here')).toBeVisible();
  await game.picture('google', { languages: ['en'], also: ['small'] });
  await game.page.getByTestId('dialog-link').click();
  await expect.poll(() => game.do((g) => g.diary().opened)).toEqual(['https://policies.google.com/privacy']);
  await expect(dialog(game).getByText('Google helps here'), 'the question stays open').toBeVisible();
  await yes(game).click();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  // a touch beside the sentences is a no
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();
  await expect(signs(game)).toBeHidden();
  await enter(game).click();
  await expect(dialog(game).getByText(SAFETY), 'the second time only the safety sentences').toBeVisible();
});

test('little ones hear the safety sentences without any setting', async ({ game }) => {
  test.setTimeout(120_000);
  const spoken = await listen(game);
  await game.open({ age: 'little', stage: true });
  await game.do((g) => g.room({ support: 'full' }));
  await game.do((g) => g.nav.push('gallery', { page: 'room' }));
  await enter(game).click();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  await expect
    .poll(async () => (await spoken()).filter((line) => line?.includes('steps, tables, streets')).length)
    .toBe(1);
  await yes(game).click();
  await expect.poll(async () => (await spoken()).at(-1), { message: 'the voice goes with the question' }).toBeNull();
});

test('five times in and out, and the Mist still thins', async ({ game }) => {
  test.setTimeout(540_000);
  await open(game, 'room');
  // it is about the engines that come and go, not about beauty
  await game.do((g) => g.quality('low'));
  for (let i = 0; i < 5; i++) {
    // from the second time on a child is quicker than the last model
    await goIn(game, i === 0);
    await game.page.getByTestId('room-leave').click();
    await expect(enter(game)).toBeVisible();
    await game.page.waitForTimeout(1_200);
    expect(await game.do((g) => g.stage(40_000))).toBe(true);
  }
  await goIn(game);
  await game.picture('sixth-mist', { languages: ['en'] });
  for (let i = 0; i < 4; i++) await game.page.getByTestId('room-mist').click();
  await game.page.waitForTimeout(7_000);
  await game.picture('sixth-clear', { languages: ['en'] });
});

test('no door where the phone cannot do it, and none on walks when the family has switched it off', async ({
  game,
}) => {
  await openQuickly(game, 'room');
  await game.do((g) => g.stores.device.getState().change({ arEncounters: false }));
  await expect(enter(game)).toBeHidden();
  // a photo at home is another thing
  await game.page.getByTestId('room-photo').click();
  await expect(enter(game)).toBeVisible();
  await game.do((g) => {
    g.nav.back();
    g.room({ support: 'none' });
  });
  await game.do((g) => g.nav.push('gallery', { page: 'room/photo' }));
  await expect(game.page.getByTestId('room-cannot')).toBeVisible();
  await expect(enter(game)).toBeHidden();
});

test('a four-year-old drums on everything', async ({ game }) => {
  test.setTimeout(240_000);
  await openQuickly(game, 'room');
  await game.do((g) => g.quality('low'));
  // two taps are one question
  await enter(game).dblclick();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();
  await expect(enter(game)).toBeVisible();

  // the screen goes while the question is open: the yes comes too late, and nothing opens
  await enter(game).click();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  await game.do((g) => g.nav.back());
  await yes(game).click();
  await expect(dialog(game)).toBeHidden();
  await game.do((g) => g.nav.push('gallery', { page: 'room' }));
  await expect(enter(game)).toBeVisible();
  await expect(signs(game)).toBeHidden();

  // out again while the curtain closes, in the pause without an engine, and while the room is being built
  for (const wait of [0, 550, 1_000]) {
    await enter(game).click();
    await yes(game).click();
    await expect(signs(game)).toBeVisible();
    await game.page.waitForTimeout(wait);
    await game.page.getByTestId('room-leave').dispatchEvent('click');
    await expect(enter(game)).toBeVisible();
    expect(await game.do((g) => g.stage(40_000))).toBe(true);
  }

  await goIn(game);
  await says(game, 'Tap the floor');
  // on a slow phone nothing glows, and the Mist was soot there
  expect(await darkest(game, { x: 90, y: 300, width: 210, height: 180 }), 'silver, never dark').toBeGreaterThan(115);
  const { width, height } = game.page.viewportSize()!;
  // it changes its way again and again, and the last finger wins. One in the corner is the wall behind the carpet
  for (const [x, y] of [
    [0.2, 0.62],
    [0.8, 0.6],
    [0.05, 0.5],
    [0.5, 0.47],
    [0.5, 0.47],
    [0.75, 0.66],
  ] as const)
    await game.page.mouse.click(width * x, height * y);
  await game.page.waitForTimeout(6_000);
  await game.picture('drummed', { languages: ['en'] });

  // another page lies above: the camera does not look on behind it
  await game.do((g) => g.nav.push('gallery', { page: 'form' }));
  await expect(signs(game)).toBeHidden();
  await game.do((g) => g.nav.back());
  await expect(enter(game)).toBeVisible();
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
});

test('another app in front closes the camera, and Google is asked with a grown-up again when it never looked', async ({
  game,
}) => {
  test.setTimeout(180_000);
  await openQuickly(game, 'room', { phone: 'android' });
  await game.do((g) => {
    g.quality('low');
    g.grownUp('yes');
  });
  await enter(game).click();
  await expect(dialog(game).getByText('Google helps here')).toBeVisible();
  await yes(game).click();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  await yes(game).click();
  // the question of the Play Store lies above us before the camera has seen anything
  await expect(signs(game)).toBeVisible();
  await away(game, true);
  await expect(signs(game)).toBeHidden();
  await away(game, false);

  await enter(game).click();
  await expect(dialog(game).getByText('Google helps here')).toBeVisible();
  await yes(game).click();
  await yes(game).click();
  await expect(signs(game)).toBeVisible();
  await says(game, 'Tap the floor');
  // a call comes in the middle of it: no question about Google, but the stairs may be new
  await away(game, true);
  await expect(signs(game)).toBeHidden();
  await game.page.waitForTimeout(2_000);
  await away(game, false);
  expect(await game.do((g) => g.stage(40_000))).toBe(true);
  await enter(game).click();
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
});

test('a grandmother with large letters on the smallest phone', async ({ game }) => {
  test.setTimeout(240_000);
  const spoken = await listen(game);
  const heard = (words: string) =>
    expect.poll(async () => (await spoken()).some((line) => line?.includes(words)), { timeout: 25_000 }).toBe(true);
  await game.page.setViewportSize({ width: 320, height: 568 });
  await openQuickly(game, 'room', { floor: false, table: false, phone: 'android' });
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => {
      g.stores.device.getState().change({ locale: tongue, bigButtons: true, calmMotion: true, readAloud: true });
      g.quality('low');
      g.grownUp('yes');
      g.permit('camera', 'unasked');
      void g.services.local.remove('ar.google');
    }, locale);
    const large = async (name: string) => {
      await largeLetters(game);
      await game.picture(name, { languages: [locale] });
      const [button, card] = await Promise.all([
        yes(game).boundingBox(),
        game.page.getByTestId('dialog').boundingBox(),
      ]);
      expect(button!.y + button!.height).toBeLessThan(card!.y + card!.height);
    };
    await enter(game).click();
    await expect(dialog(game)).toBeVisible();
    await large('large-camera');
    await game.do((g) => g.permit('camera', 'granted'));
    await yes(game).click();
    await expect(dialog(game).getByText('Google Play').first()).toBeVisible();
    await large('large-google');
    await yes(game).click();
    await expect(dialog(game).getByText(locale === 'en' ? SAFETY : 'escalones')).toBeVisible();
    await large('large-safety');
    await heard(locale === 'en' ? 'steps, tables, streets' : 'escalones, mesas, calles');
    await yes(game).click();
    await expect(signs(game)).toBeVisible();
    await heard(locale === 'en' ? 'Look at the floor' : 'Mira al suelo');
    await game.page.waitForTimeout(3_000);
    await largeLetters(game);
    await game.picture('large-search', { languages: [locale] });
    await game.page.getByTestId('room-leave').click();
    await expect(enter(game)).toBeVisible();
    expect(await game.do((g) => g.stage(40_000))).toBe(true);
  }
});

test('no network, the camera refused, then allowed by a grown-up: the room opens', async ({ game }) => {
  test.setTimeout(150_000);
  await openQuickly(game, 'room');
  await game.do((g) => {
    g.quality('low');
    g.offline(true);
    g.permit('camera', 'denied');
    g.grownUp('yes');
  });
  await enter(game).click();
  await expect(dialog(game).getByText('The camera is switched off')).toBeVisible();
  await yes(game).click();
  await expect.poll(() => game.do((g) => g.diary().opened)).toEqual(['settings']);
  await away(game, true);
  await game.do((g) => g.permit('camera', 'granted'));
  await away(game, false);
  await goIn(game);
  await says(game, 'Tap the floor');
});

test('a phone that loses sight again and again, on a tablet', async ({ game }) => {
  test.setTimeout(240_000);
  await game.page.setViewportSize({ width: 820, height: 1180 });
  await open(game, 'room/photo');
  await goIn(game);
  await says(game, 'they come over');
  for (let i = 0; i < 3; i++) {
    await game.do((g) => g.room({ sight: 'none' }));
    await says(game, 'Where are we?');
    if (i === 0) await game.picture('tablet-lost', { languages: ['es'] });
    await game.do((g) => g.room({ sight: 'good' }));
    await expect(signs(game).getByText('Where are we?')).toBeHidden({ timeout: 15_000 });
  }
  await game.picture('tablet-three', { languages: ['en'] });
  // a nine-year-old runs with it
  await game.do((g) => g.stores.world.setState({ calm: false }));
  await says(game, 'First we stand still');
  await expect(signs(game), 'and nobody runs on behind a camera').toBeHidden({ timeout: 40_000 * PATIENCE });
  await expect(game.text('First we stand still')).toBeVisible();
});

// ---------------------------------------------------------------- the doors in the screens

const leaveRoom = (game: Game) =>
  game.page.getByTestId('encounter-leave-room').or(game.page.getByTestId('photo-leave-room'));
const onTable = (game: Game) => game.page.getByTestId('on-our-table');
const closeTable = (game: Game) => game.page.getByTestId('room-leave');
/** The phone does not go to sleep now. */
const bright = (game: Game) => game.do((g) => g.diary().awake.at(-1) ?? false);
/** Whatever a screen has asked first, the safety sentences are the last thing. */
async function allClear(game: Game, seconds = 40): Promise<void> {
  await expect(dialog(game).getByText(SAFETY)).toBeVisible();
  await yes(game).click();
  await expect(signs(game).or(leaveRoom(game)).first()).toBeVisible();
  await game.page.waitForTimeout(1_200);
  const there = await game.do((g, ms) => g.stage(ms, 1), seconds * 1_000 * PATIENCE);
  expect(there, `everybody is there, except ${await game.do((g) => g.awaited().join(', '))}`).toBe(true);
}
/** A real phone knows from its first second whether it can show the room. This one has just learned it, so the globe asks once more. */
async function globeAgain(game: Game): Promise<void> {
  await game.do((g) => g.nav.reset('album'));
  await game.at('album');
  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
}
/** The back button of an Android phone. */
const backButton = (game: Game) => game.do((g) => g.nav.back());

test('the own globe stands on the kitchen table, with the real streets in it', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.room({ support: 'full' }));
  // with the shadows that most phones can do
  await game.do((g) => g.quality('high'));
  await game.do((g) => g.place());
  await globeAgain(game);
  await expect(onTable(game)).toBeVisible();
  await game.everythingOnStage({ seconds: 60 });
  await expect(game.text(/An invented town/)).toHaveCount(0);
  await game.picture('door-table', { also: ['small'] });

  await onTable(game).click();
  await allClear(game);
  await says(game, 'Tap the glass');
  // now the streets of the map can be seen, and with them stands who made it
  await expect(game.text(/An invented town/)).toBeVisible();
  expect(await game.do((g, ms) => g.stage(ms, 3), 60_000 * PATIENCE)).toBe(true);
  // the shelf is gone, and its place belongs to the only button
  const close = (await closeTable(game).boundingBox())!;
  expect(close.y + close.height).toBeGreaterThan(game.page.viewportSize()!.height - 40);
  expect(await bright(game), 'everybody bends over the globe, and nobody touches the phone').toBe(true);
  await game.picture('table-globe', { also: ['small', 'tablet'] });

  // a finger on the glass: it snows, and nothing else happens
  const before = await game.do((g) => JSON.stringify(g.state().player));
  const { width, height } = game.page.viewportSize()!;
  for (const [i, wait] of [500, 1_100, 1_700].entries()) {
    await game.page.mouse.click(width / 2, height * 0.45);
    await expect(signs(game).getByText('Tap the glass')).toBeHidden();
    await game.page.waitForTimeout(wait);
    await game.page.screenshot({ path: `.shots/room/table-snow-${i + 1}.png` });
    await game.page.waitForTimeout(3_000);
  }
  expect(await game.do((g) => JSON.stringify(g.state().player))).toBe(before);
  // its streets are those around the home, and a picture can leave the phone
  expect(await game.do((g) => g.snapshot())).toBeNull();

  await game.do((g) => g.room({ light: 120 }));
  await game.page.waitForTimeout(3_000);
  await game.picture('table-evening', { languages: ['en'] });

  await backButton(game);
  await expect(signs(game)).toBeHidden();
  await game.at('globe');
  await expect(onTable(game)).toBeVisible();
  expect(await bright(game)).toBe(false);
  expect(await game.do((g, ms) => g.stage(ms), 40_000 * PATIENCE)).toBe(true);

  // nobody has a table: the carpet is fine
  await game.do((g) => g.room({ light: 1_000, floor: false, table: false }));
  await onTable(game).click();
  await allClear(game);
  await says(game, 'Show me a table');
  await game.picture('table-searching', { also: ['small'] });
  await game.do((g) => g.room({ floor: true }));
  await says(game, 'Tap the glass');
  expect(await game.do((g, ms) => g.stage(ms, 3), 60_000 * PATIENCE)).toBe(true);
  await game.picture('table-carpet', { also: ['small'] });
});

const WHO = 'snoozle';
interface Meeting {
  stage?: boolean;
  around?: Partial<PretendRoom>;
  size?: Size;
  /** It has what it needed already, and only its ribbon is missing. */
  ribbon?: boolean;
}
/** Out together, and somebody sits in the Mist right in front of the family. */
async function meet(game: Game, { stage = true, around = {}, ribbon = false, ...rest }: Meeting = {}): Promise<void> {
  await game.open({ age: 'kid', stage, ...rest });
  await game.do((g, change) => g.room({ support: 'full', ...change }), around);
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
  await stopTime(game);
  const who = content.speciesById.get(WHO)!;
  const soft = ELEMENTS.filter((one) => effectOn(one, who) === 'soft');
  await game.do(
    (g, { id, mood, soft, ribbon }) => {
      const now = () => g.stores.game.getState().player.encounter!;
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      if (!ribbon) return;
      g.run({ type: 'purify.feeling', guess: mood });
      while (now().phase === 'soothe') {
        const charm = now().charms.find((one) => soft.includes(one)) ?? now().charms[0]!;
        g.run({ type: 'purify.round', charm, score: 1 });
      }
    },
    { id: WHO, mood: who.mood, soft, ribbon },
  );
  await game.at('encounter');
}
const encounterDoor = (game: Game) => game.page.getByTestId('encounter-room');
const part = (game: Game, id: string | RegExp) => game.page.getByTestId(id).filter({ visible: true });
const meeting = async (game: Game) => (await game.state()).player.encounter;

test('a meeting in the own room, from the Mist to the true colours', async ({ game }) => {
  test.setTimeout(480_000);
  const { mood, seal } = content.speciesById.get(WHO)!;
  await meet(game, { around: { floor: false, table: false } });
  expect(await game.do((g, ms) => g.stage(ms), 60_000 * PATIENCE)).toBe(true);
  await expect(encounterDoor(game)).toBeVisible();
  await game.picture('door-encounter', { also: ['small'] });
  await encounterDoor(game).click();
  await allClear(game);
  // no beat runs away while everybody still looks for the floor
  await goOn(game);
  await says(game, 'Look at the floor');
  await game.page.waitForTimeout(2_500);
  await expect(part(game, 'feeling-question')).toHaveCount(0);
  await expect(encounterDoor(game)).toHaveCount(0);
  await game.picture('encounter-searching', { also: ['small'] });

  await stopTime(game);
  await game.do((g) => g.room({ floor: true }));
  await says(game, 'Tap the floor');
  await expect(game.text('Somebody is in there'), 'Wick says one thing at a time').toHaveCount(0);
  await expect(signs(game)).toBeHidden({ timeout: 15_000 * PATIENCE });
  await expect(game.text('Somebody is in there')).toBeVisible();
  expect(await game.do((g, ms) => g.stage(ms, 2), 60_000 * PATIENCE)).toBe(true);
  await game.picture('encounter-mist', { also: ['small'] });
  await goOn(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  await game.page.waitForTimeout(1_500);
  await game.picture('encounter-feel', { also: ['small'] });
  await part(game, `feeling-${mood}`).click();

  for (let round = 0; (await meeting(game))?.phase === 'soothe' && round < 6; round++) {
    await expect(part(game, 'charm-table')).toBeVisible();
    if (!round) await game.picture('encounter-soothe', { also: ['small'] });
    const { charms } = (await meeting(game))!;
    await part(
      game,
      `charm-${charms.find((one) => effectOn(one, content.speciesById.get(WHO)!) === 'soft') ?? charms[0]}`,
    ).click();
    if (!round) {
      await expect(part(game, 'game-enough')).toBeVisible();
      await game.page.screenshot({ path: '.shots/room/encounter-game.en.png' });
    }
    await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
    await expect(part(game, /^answer-/)).toBeVisible();
  }
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await game.page.waitForTimeout(1_500);
  await game.picture('encounter-ribbon', { also: ['small'] });
  await drawRibbon(game, seal);
  await expect(part(game, 'encounter-name')).toBeVisible();
  await stopTime(game);
  await game.page.waitForTimeout(2_500);
  await game.picture('encounter-true-colours', { also: ['small'] });
  await goOn(game);
  await expect(part(game, 'encounter-go-on')).toBeVisible({ timeout: 30_000 * PATIENCE });
  await game.page.waitForTimeout(1_500);
  await expect(leaveRoom(game), 'it stays open until the end').toBeVisible();
  await game.picture('encounter-card', { also: ['small'] });
  // this button means the screen, not only the camera
  await part(game, 'encounter-go-on').click();
  await game.at('globe');
  await expect(leaveRoom(game)).toBeHidden();
  expect((await game.state()).player.album[WHO]).toMatchObject({ purified: 1 });
});

// one hand holds the phone and the other one draws: the camera loses sight of the floor again and again
test('a camera that has lost its way moves no glass under a finger, and Wick says it afterwards', async ({ game }) => {
  test.setTimeout(300_000);
  await meet(game, { ribbon: true, size: 'small' });
  await game.do((g) => g.quality('low'));
  await encounterDoor(game).click();
  await allClear(game);
  await goOn(game);
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await expect(signs(game), 'the floor has been explained').toBeHidden({ timeout: 15_000 * PATIENCE });
  await game.page.waitForTimeout(1_500);
  const before = await part(game, 'ribbon-glass').boundingBox();

  await game.do((g) => g.room({ sight: 'bare' }));
  await game.page.waitForTimeout(8_000);
  await expect(signs(game)).toBeHidden();
  expect(await part(game, 'ribbon-glass').boundingBox()).toEqual(before);
  await drawRibbon(game, content.speciesById.get(WHO)!.seal);
  await says(game, 'Where are we?');
});

test('without the camera the meeting goes on, and the way back closes the camera first', async ({ game }) => {
  test.setTimeout(300_000);
  const { mood } = content.speciesById.get(WHO)!;
  await meet(game);
  await game.do((g) => g.quality('low'));
  // refused: a kind sentence, and everybody is where they were
  await game.do((g) => g.permit('camera', 'denied'));
  await encounterDoor(game).click();
  await expect(dialog(game).getByText('The camera is switched off')).toBeVisible();
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();
  await expect(leaveRoom(game)).toBeHidden();
  await goOn(game);
  await part(game, `feeling-${mood}`).click();
  await expect(part(game, 'charm-table')).toBeVisible();
  const before = JSON.stringify(await meeting(game));

  await game.do((g) => g.permit('camera', 'granted'));
  await encounterDoor(game).click();
  await allClear(game);
  await expect(part(game, 'charm-table')).toBeVisible();
  await backButton(game);
  await expect(leaveRoom(game)).toBeHidden();
  await game.at('encounter');
  await expect(dialog(game), 'nobody asks anything').toBeHidden();
  await expect(encounterDoor(game)).toBeVisible();
  await expect(part(game, 'charm-table')).toBeVisible();
  expect(JSON.stringify(await meeting(game))).toBe(before);
  // the next one asks as always
  await backButton(game);
  await expect(game.text('Shall it wait here for you?')).toBeVisible();
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();

  // the button that says it means the whole meeting, also in front of the camera
  await encounterDoor(game).click();
  await allClear(game);
  await part(game, 'encounter-later').click();
  await expect(game.text('Shall it wait here for you?')).toBeVisible();
  await yes(game).click();
  await game.at('globe');
  await expect(leaveRoom(game)).toBeHidden();
});

const openCamera = (game: Game) => game.page.getByTestId('photo-open-camera');
const where = (game: Game) => game.page.getByTestId('photo-where');
/** The photo spot, with three friends who are written into the store. */
async function photo(game: Game, chosen = true): Promise<void> {
  await game.do((g, asked) => {
    const { player } = g.state();
    const ids = ['snoozle', 'fortling', 'plumpo'];
    const creatures = Object.fromEntries(
      ids.map((speciesId, i) => [
        `f${i}`,
        {
          uid: `f${i}`,
          speciesId,
          level: 3,
          love: 40,
          prismatic: false,
          size: 'normal' as const,
          metAt: i,
          metRealm: player.realm,
          origin: 'walkby' as const,
          buddyMeters: 0,
          sinceGlowUp: 0,
        },
      ]),
    );
    g.stores.game.setState({ player: { ...player, creatures, team: [], buddy: null } });
    g.nav.push('photo', asked ? { uids: Object.keys(creatures) } : undefined);
  }, chosen);
  await game.at('photo');
}

test('a photo of three friends in the own room, and nothing is kept without a grown-up', async ({ game }) => {
  test.setTimeout(420_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.room({ support: 'full' }));
  await photo(game);
  // the room is chosen, and it waits for a finger
  await expect(openCamera(game)).toBeVisible();
  await expect(leaveRoom(game)).toBeHidden();
  expect(await game.do((g, ms) => g.stage(ms), 60_000 * PATIENCE)).toBe(true);
  await game.picture('door-photo', { also: ['small'] });
  // on the smallest phone the shelf with the friends is whole, and the corner leads to the globe and back
  const size = game.page.viewportSize()!;
  await game.page.setViewportSize({ width: 320, height: 568 });
  await game.settled();
  const plate = game.page.getByTestId('photo-panel').getByRole('checkbox').first();
  await expect(plate).toBeInViewport({ ratio: 0.99 });
  await where(game).click();
  await expect(openCamera(game)).toHaveCount(0);
  await expect(game.control('Take the picture')).toBeVisible();
  await where(game).click();
  await expect(dialog(game).getByText(SAFETY), 'the room is behind a question, always').toBeVisible();
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();
  await game.page.setViewportSize(size);
  await game.do((g) => g.nav.back());
  await photo(game);
  await openCamera(game).click();
  await allClear(game);
  await game.page.waitForTimeout(2_000);
  await game.picture('photo-room', { also: ['small'] });

  const shutter = game.control('Take the picture');
  await expect(shutter).toBeEnabled();
  await shutter.click();
  await expect(game.control('Another one')).toBeVisible({ timeout: 40_000 * PATIENCE });
  await game.picture('photo-print', { also: ['small'] });
  await game.do((g) => g.grownUp('no'));
  await game.tap('Keep it');
  await game.settled();
  expect(await game.do((g) => [...g.diary().saved, ...g.diary().shared])).toEqual([]);
  await expect(game.control('Another one')).toBeVisible();
  await game.do((g) => g.grownUp('yes'));
  await game.tap('Keep it');
  await expect.poll(() => game.do((g) => g.diary().saved.length)).toBe(1);

  // thrown away: back to the friends, who still stand in the room
  await expect(shutter).toBeVisible();
  await expect(leaveRoom(game)).toBeVisible();
  await shutter.click();
  await expect(game.control('Another one')).toBeVisible({ timeout: 40_000 * PATIENCE });
  await backButton(game);
  await expect(shutter).toBeVisible();
  await expect(leaveRoom(game), 'the first step back only throws the picture away').toBeVisible();
  await backButton(game);
  await expect(leaveRoom(game)).toBeHidden();
  await game.at('photo');
  // on the globe now, where one touch makes a picture
  await expect(where(game)).toBeVisible();
  await expect(openCamera(game)).toHaveCount(0);
  await expect(shutter).toBeEnabled();
  expect(await game.do((g) => g.diary().saved.length)).toBe(1);
});

test('drumming, a call, a dark room and the largest letters around the globe on the table', async ({ game }) => {
  test.setTimeout(420_000);
  await game.page.setViewportSize({ width: 320, height: 568 });
  await game.open({ age: 'little', stage: true });
  await game.do((g) => {
    g.room({ support: 'full', light: 90 });
    g.quality('low');
    g.stores.device.getState().change({ locale: 'es', leftHanded: true, bigButtons: true, calmMotion: true });
    g.letters(2);
  });
  await game.do((g) => g.place());
  await globeAgain(game);
  await expect(onTable(game)).toBeVisible();
  await game.page.waitForTimeout(1_000);
  await game.page.screenshot({ path: '.shots/room/table-door-large.es.png' });
  // two fingers on the button, and one that does not wait for the answer
  await onTable(game).dblclick();
  await expect(yes(game)).toHaveCount(1);
  await game.page.getByTestId('dialog-no').click();
  await expect(dialog(game)).toBeHidden();
  await expect(signs(game)).toBeHidden();

  await onTable(game).click();
  await yes(game).dblclick();
  await expect(signs(game)).toBeVisible();
  // the curtain still closes, and a hand drums on everything
  const { width, height } = game.page.viewportSize()!;
  for (let i = 0; i < 12; i++) await game.page.mouse.click(width * (0.2 + 0.05 * i), height * (0.3 + 0.03 * (i % 4)));
  await game.at('globe');
  await expect(signs(game).getByText('Toca el cristal')).toBeVisible({ timeout: 40_000 * PATIENCE });
  expect(await game.do((g, ms) => g.stage(ms, 2), 60_000 * PATIENCE)).toBe(true);
  await game.page.screenshot({ path: '.shots/room/table-large-dark.es.png' });
  const button = (await closeTable(game).boundingBox())!;
  for (let i = 0; i < 15; i++) await game.page.mouse.click(width / 2, height * 0.42, { delay: 20 });
  await expect(signs(game).getByText('Toca el cristal')).toBeHidden();
  expect((await closeTable(game).boundingBox())!.y, 'the button stays where it was').toBeCloseTo(button.y, 0);
  await game.page.screenshot({ path: '.shots/room/table-drummed.es.png' });

  // somebody calls: the camera does not look on, and the globe on the screen is there again
  await away(game, true);
  await expect(signs(game)).toBeHidden();
  await away(game, false);
  await expect(onTable(game)).toBeVisible();
  expect(await game.do((g, ms) => g.stage(ms), 40_000 * PATIENCE)).toBe(true);
  // a grandfather has no table and no carpet: the way back is the next step
  await game.do((g) => g.room({ light: 1_000, floor: false, table: false }));
  await onTable(game).click();
  await yes(game).click();
  await expect(signs(game).getByText('No encuentro un buen lugar')).toBeVisible({ timeout: 40_000 * PATIENCE });
  await game.page.screenshot({ path: '.shots/room/table-none-large.es.png' });
  await closeTable(game).click();
  await expect(game.page.getByTestId('start-walk')).toBeVisible();
});

test('the camera closes in the middle of a photo, and the picture is still one', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.room({ support: 'full' }));
  await photo(game);
  await openCamera(game).click();
  await allClear(game);
  await game.control('Take the picture').click();
  // the call comes while everybody jumps for joy
  await away(game, true);
  await away(game, false);
  await expect(leaveRoom(game)).toBeHidden();
  await expect(game.control('Another one')).toBeVisible({ timeout: 60_000 * PATIENCE });
  await game.picture('photo-after-a-call', { languages: ['en'] });
  // the camera was not opened again by itself
  await game.tap('Another one');
  await expect(where(game)).toBeVisible();
  await expect(leaveRoom(game)).toBeHidden();
  expect(await game.do((g) => [...g.diary().saved, ...g.diary().shared])).toEqual([]);
});

test('no button promises a camera that this phone or this family does not have', async ({ game }) => {
  test.setTimeout(240_000);
  /** Every door is looked for on its own screen. */
  const doors = async () => {
    await globeAgain(game);
    await game.page.waitForTimeout(600);
    const table = (await onTable(game).count()) > 0;
    await photo(game);
    await game.page.waitForTimeout(600);
    const here = (await where(game).count()) > 0;
    await game.do((g) => g.nav.reset('globe'));
    await game.at('globe');
    return { table, photo: here };
  };
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => {
    g.quality('low');
    g.room({ support: 'none' });
  });
  await game.do((g) => g.place());
  expect(await doors(), 'a phone that cannot do it').toEqual({ table: false, photo: false });
  await game.do((g) => g.room({ support: 'full' }));
  expect(await doors()).toEqual({ table: true, photo: true });
  await game.do((g) => g.stores.device.getState().change({ arEncounters: false }));
  expect(await doors(), 'the switch is about walks').toEqual({ table: true, photo: true });

  await meet(game);
  await expect(encounterDoor(game)).toBeVisible();
  await game.do((g) => g.stores.device.getState().change({ arEncounters: false }));
  await expect(encounterDoor(game)).toHaveCount(0);

  // the painted sky has no engine
  await meet(game, { stage: false });
  await game.page.waitForTimeout(600);
  await expect(encounterDoor(game)).toHaveCount(0);
  await goOn(game);
  await game.do((g) => g.run({ type: 'purify.leave' }));
  expect(await doors(), 'without the 3D picture').toEqual({ table: false, photo: false });
});
