/** Trays: sheets that belong to one screen. The workshop has one with three hundred rows in it. */

import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { slide } from './support/slide.ts';

const open = async (game: Game): Promise<void> => {
  await game.do((g) => g.nav.push('gallery', { page: 'sheets' }));
  await game.at('gallery');
  // the page begins with a small sheet of its own
  await game.page.getByRole('button', { name: 'Close' }).last().click();
  await game.tap('A tray, always tall');
  await expect(game.page.getByTestId('tray-gallery')).toBeVisible();
};

for (const size of ['phone', 'small', 'tablet'] as const)
  test(`a tall tray has room for its list on ${size}, from the first row to the last`, async ({ game }) => {
    await game.open({ size });
    await open(game);
    await game.settled();
    await game.picture(`tall-${size}`, { languages: ['en'] });

    const list = game.page.getByTestId('many-friends');
    const box = (await list.boundingBox())!;
    const { height } = game.page.viewportSize()!;
    // the list gets what is left below the handle and the title, down to the edge of the screen
    expect(box.height).toBeGreaterThan(height * 0.6);
    expect(Math.round(box.y + box.height)).toBe(height);
    // rows are made while somebody scrolls, and the list grows with them: its end is where it stays the same for a while
    await list.evaluate(async (one) => {
      for (let i = 0, calm = 0; i < 500 && calm < 10; i++) {
        const end = one.scrollHeight;
        one.scrollTop = end;
        await new Promise((done) => setTimeout(done, 30));
        calm = one.scrollHeight === end && one.textContent?.includes('Friend number 300') ? calm + 1 : 0;
      }
    });
    await game.settled();
    await expect(game.text('Friend number 300')).toBeInViewport({ ratio: 1 });
    await game.picture(`tall-end-${size}`, { languages: ['en'] });
  });

test('a tray closes with its handle and with every way back, and its screen is still there', async ({ game }) => {
  await game.open();
  await open(game);
  const tray = game.page.getByTestId('tray-gallery');
  // the screen below is silent for screen readers while the tray is open
  await expect(game.page.getByTestId('screen-gallery')).toHaveAttribute('aria-hidden', 'true');
  expect((await game.state()).screen).toBe('gallery');
  await game.do((g) => g.nav.back());
  await expect(tray).toHaveCount(0);
  await expect(game.page.getByTestId('screen-gallery')).not.toHaveAttribute('aria-hidden', 'true');

  await game.tap('A tray, always tall');
  await expect(tray).toBeVisible();
  await game.settled();
  const handle = (await tray.getByRole('button', { name: 'Close' }).first().boundingBox())!;
  const x = handle.x + handle.width / 2;
  await game.page.mouse.move(x, handle.y + 20);
  await game.page.mouse.down();
  await game.page.mouse.move(x, handle.y + 420, { steps: 12 });
  await game.page.mouse.up();
  await expect(tray).toHaveCount(0);
  await game.at('gallery');
});

/**
 * Fingers that run and slow down before they leave the glass. The gesture believes that they fly backwards, with more than 1,500 points a second
 * (apps/mobile/src/ui/course.ts). Once a sheet closed that somebody had pushed up, a note left that was pulled down, and the globe spun back.
 */
const LAZY = [0, 70, 126, 168, 196, 210, 210.4, 210.7, 211];
const QUICK = [0, 30, 60, 90, 120];
const back = (path: readonly number[]): number[] => path.map((away) => -away);

test('a sheet stays when it is pushed up, and closes when it is pulled down, also by a finger that slows down', async ({
  game,
}) => {
  await game.open();
  await open(game);
  const tray = game.page.getByTestId('tray-gallery');
  const handle = tray.getByRole('button', { name: 'Close' }).first();
  await game.settled();
  const before = (await handle.boundingBox())!;
  for (const path of [LAZY, QUICK]) {
    await slide(handle, 'y', back(path));
    await game.settled();
    expect(await tray.count(), 'whoever pushes it up wants to keep it').toBe(1);
  }
  expect((await handle.boundingBox())!.y).toBeCloseTo(before.y, 0);

  // not even a third of the way: only the quick finger closes it
  for (const path of [QUICK, [0, 30, 60, 110, 145, 150, 150.2, 150.4, 150.6]]) {
    await slide(handle, 'y', path);
    await expect(tray, `a finger that pulls ${path.join()} closes it`).toHaveCount(0);
    await game.tap('A tray, always tall');
    await expect(tray).toBeVisible();
    await game.settled();
  }
  // somebody who is not quick has only had a look
  await slide(handle, 'y', [0, 20, 40, 60, 75, 85, 92, 96, 98, 99]);
  await game.settled();
  await expect(tray).toBeVisible();
});

test('a note that is pulled down stays, and one that is pushed up goes', async ({ game }) => {
  // another one may wait behind it
  const note = game.page.getByTestId('toast').filter({ hasText: /moves into your garden/ });
  await game.open({ age: 'kid' });
  await game.do((g) => g.give([{ type: 'creature', speciesId: 'drippopotamus' }]));
  await expect(note).toBeVisible();
  for (const path of [LAZY, QUICK]) {
    await slide(note, 'y', path);
    // on its way out it takes 190 ms
    await game.page.waitForTimeout(500);
    expect(await note.count(), 'whoever pulls it down wants to read it').toBe(1);
  }
  // so little that only its speed says what the finger wants
  await slide(note, 'y', [0, -4, -9, -14, -20]);
  await expect(note).toHaveCount(0, { timeout: 1_500 });
});

test('the globe goes on turning the way of the finger, or rests, but never spins back', async ({ game }) => {
  test.setTimeout(180_000);
  await game.open({ age: 'kid', stage: true, size: 'small' });
  await game.do((g) => g.quality('low'));
  await game.do((g) => g.scene({ kind: 'globe', view: 'follow' }));
  await game.everythingOnStage({ seconds: 80 });
  // on a slow computer the globe would have come half way back before anybody has asked
  await holdTime(game);
  const glass = game.page.getByTestId('stage-touch');
  const yaw = (): Promise<number> => game.do((g) => g.yaw());
  /** How far the globe turns while the finger is there, and how far after it. */
  const turned = async (path: readonly number[]): Promise<{ by: number; after: number }> => {
    const start = await yaw();
    await slide(glass, 'x', path);
    const gone = await yaw();
    await pass(game, 1);
    return { by: gone - start, after: (await yaw()) - gone };
  };
  for (const [way, there] of [
    [-1, (path: readonly number[]) => path],
    [1, back],
  ] as const) {
    const lazy = await turned(there(LAZY));
    expect(lazy.by * way, 'the finger turns it').toBeGreaterThan(30);
    expect(lazy.after * way, 'and it does not come back').toBeGreaterThan(-3);
    const quick = await turned(there(QUICK));
    expect(quick.by * way).toBeGreaterThan(15);
    expect(quick.after * way, 'a quick finger gives it a swing').toBeGreaterThan(30);
  }
});
