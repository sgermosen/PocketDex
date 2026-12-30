/** Trays: sheets that belong to one screen. The workshop has one with three hundred rows in it. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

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
