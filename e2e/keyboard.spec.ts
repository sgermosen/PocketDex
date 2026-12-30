/** Whoever types sees the field, its note and the next step. The keyboard is pretended, because a browser never opens one. */
import type { Locator } from '@playwright/test';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';

/** Keyboards with their row of suggestions, as high as on a phone of this size. The bigger one has the safe edge in it. */
const KEYBOARDS = { phone: 336, small: 260 } as const;

const open = async (game: Game): Promise<void> => {
  await game.do((g) => g.nav.push('gallery', { page: 'form' }));
  await game.at('gallery');
  await game.settled();
};
const keyboard = (game: Game, points: number): Promise<void> => game.do((g, height) => g.keyboard(height), points);
const field = (game: Game, name: string): Locator => game.page.getByTestId(`form-${name}`).filter({ visible: true });
const lowerEdge = async (one: Locator): Promise<number> => {
  const box = await one.boundingBox();
  if (!box) throw new Error('It is not on the screen');
  return Math.round(box.y + box.height);
};
const upperEdge = async (one: Locator): Promise<number> => Math.round((await one.boundingBox())!.y);

for (const size of ['phone', 'small'] as const) {
  test(`on a page the field, its note and the next step stay above the keyboard on ${size}`, async ({ game }) => {
    await game.open({ size });
    await open(game);
    const { height } = game.page.viewportSize()!;
    const next = game.page.getByTestId('form-next');
    const before = await upperEdge(next);

    await field(game, 'password').click();
    await keyboard(game, KEYBOARDS[size]);
    await game.page.keyboard.type('short');
    const note = game.text('At least 12 characters');
    await expect.poll(() => lowerEdge(next)).toBeLessThanOrEqual(height - KEYBOARDS[size]);
    await expect.poll(async () => (await lowerEdge(note)) <= (await upperEdge(next))).toBe(true);
    expect(await upperEdge(game.text('Password'))).toBeGreaterThan(0);
    await expect(field(game, 'password')).toBeFocused();
    await game.settled();
    await game.picture(`page-${size}`, { languages: ['en'] });

    // on the way to another field nothing jumps, and that one is seen as well
    await field(game, 'mail').click();
    await expect.poll(() => upperEdge(game.text('E-mail'))).toBeGreaterThan(0);
    await expect.poll(async () => (await lowerEdge(game.text('We only write'))) <= (await upperEdge(next))).toBe(true);
    // "next" on the keyboard goes there by itself
    await game.page.keyboard.press('Enter');
    await expect(field(game, 'password')).toBeFocused();

    await keyboard(game, 0);
    await expect.poll(() => upperEdge(next)).toBe(before);
  });

  test(`a sheet stands on the keyboard with its next step on ${size}`, async ({ game }) => {
    await game.open({ size });
    await open(game);
    await game.tap('In a sheet');
    const sheet = game.page.getByTestId('tray-gallery');
    await expect(sheet).toBeVisible();
    await game.settled();
    const { height } = game.page.viewportSize()!;
    const next = sheet.getByRole('button', { name: 'Go on' });
    const before = await lowerEdge(next);

    await field(game, 'password').last().click();
    await keyboard(game, KEYBOARDS[size]);
    await game.page.keyboard.type('short');
    const note = sheet.getByText('At least 12 characters');
    await expect.poll(() => lowerEdge(next)).toBeLessThanOrEqual(height - KEYBOARDS[size]);
    await expect.poll(async () => (await lowerEdge(note)) <= (await upperEdge(next))).toBe(true);
    await game.settled();
    await game.picture(`sheet-${size}`, { languages: ['en'] });

    await keyboard(game, 0);
    await expect.poll(() => lowerEdge(next)).toBe(before);
  });

  test(`a question moves up with its field and its answers on ${size}`, async ({ game }) => {
    await game.open({ size });
    await open(game);
    await game.tap('In a question');
    const no = game.page.getByTestId('dialog-no');
    await expect(no).toBeVisible();
    await game.settled();
    const { height } = game.page.viewportSize()!;
    const before = await upperEdge(no);

    await field(game, 'code').click();
    await keyboard(game, KEYBOARDS[size]);
    await expect.poll(() => lowerEdge(no)).toBeLessThanOrEqual(height - KEYBOARDS[size]);
    const yes = game.page.getByTestId('dialog-yes');
    await expect
      .poll(async () => (await lowerEdge(game.text('Six letters and numbers.'))) <= (await upperEdge(yes)))
      .toBe(true);
    await game.settled();
    await game.picture(`question-${size}`, { languages: ['en'] });

    await keyboard(game, 0);
    await expect.poll(() => upperEdge(no)).toBe(before);
  });
}

test('only the page in which somebody types makes room, and going somewhere else puts the keyboard away', async ({
  game,
}) => {
  await game.open();
  await open(game);
  const next = game.page.getByTestId('form-next');
  const before = await upperEdge(next);
  // the keyboard of another app is still closing
  await keyboard(game, KEYBOARDS.phone);
  await game.settled();
  expect(await upperEdge(next)).toBe(before);
  await keyboard(game, 0);

  await field(game, 'password').click();
  await expect(field(game, 'password')).toBeFocused();
  await game.do((g) => g.nav.push('gallery', { page: 'type' }));
  await expect.poll(() => game.page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT');
});

test('a phone that was folded a moment ago shows the field above the keyboard as well', async ({ game }) => {
  const { page } = game;
  await game.open({ size: 'phone' });
  await open(game);
  await page.setViewportSize(SIZES.small);
  // sooner than a page comes to rest: whoever closes a phone has the finger on the field already
  await page.waitForTimeout(400);
  await field(game, 'password').tap();
  await keyboard(game, KEYBOARDS.small);
  await game.settled(900);
  const upper = await upperEdge(page.getByTestId('form-next'));
  expect(upper).toBeLessThanOrEqual(SIZES.small.height - KEYBOARDS.small);
  await expect(field(game, 'password')).toBeFocused();
  expect(await lowerEdge(field(game, 'password'))).toBeLessThanOrEqual(upper);
});
