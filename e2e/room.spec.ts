/** The real room: everything that is asked before it opens, everybody who stands in it, and the way back. The room is painted, the engine is real. */
import type { PretendRoom } from '../apps/mobile/src/services/harness/room.ts';
import type { Game } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';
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
  for (let i = 0; i < 2; i++) await game.page.getByTestId('room-mist').click();
  await game.page.waitForTimeout(7_000);
  await game.picture('true-colours');
  await game.do((g) => g.room({ light: 90 }));
  await game.page.waitForTimeout(4_000);
  await game.picture('evening', { languages: ['en'] });

  // a finger on the friend: it hops, and the screen hears about it
  const { width, height } = game.page.viewportSize()!;
  await game.page.mouse.click(width / 2, height * 0.47);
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
  expect(await game.do((g) => g.stage(40_000, 1))).toBe(true);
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
