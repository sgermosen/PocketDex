import { expect, test } from './support/game.ts';

for (const stage of [false, true])
  test(`the small fire at dusk, ${stage ? 'with' : 'without'} the 3D picture`, async ({ game }) => {
    test.setTimeout(240_000);
    await game.open({ age: 'kid', stage });
    await game.do(async (g) => {
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
    });
    await game.settled();
    await game.do((g) => g.passTime(3 * 3_600_000));
    await expect(game.page.getByTestId('sunset-campfire')).toBeVisible();
    await game.settled();
    await game.page.getByTestId('to-campfire').click();
    await expect(game.page.getByTestId('dialog-yes')).toBeVisible({ timeout: 8_000 });
    await game.page.getByTestId('dialog-no').click();
    await game.settled();
    // like the finger: two touches, one after the other, and looks in between
    for (let i = 0; i < 4; i++) {
      const box = (await game.page.getByTestId('to-campfire').boundingBox())!;
      await game.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await game.page.mouse.down();
      await game.page.waitForTimeout(70);
      await game.page.mouse.up();
      await expect(game.page.getByTestId('dialog-yes')).toBeVisible({ timeout: 8_000 });
      await game.page.getByTestId('dialog-no').click();
      await game.settled(200);
    }
  });
