/** The camera is moved as families move it: two fingers pull closer, one finger walks around. Nothing here can do what a player cannot. */
import type { Game } from '../support/game.ts';
import { expect } from '../support/game.ts';

type Spot = { x: number; y: number };

/** Fingers on the free part of the picture, all at the same time, in small steps. `at(0)` = where they begin, `at(1)` = where they lift. */
async function fingers(game: Game, at: (share: number) => Spot[]): Promise<void> {
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  // on a small screen the browser took two fingers for itself and enlarged the page. An app has no page
  await game.page.addStyleTag({ content: '* { touch-action: none !important }' });
  const hand = await game.page.context().newCDPSession(game.page);
  const touch = (type: 'touchStart' | 'touchMove', spots: Spot[]) =>
    hand.send('Input.dispatchTouchEvent', { type, touchPoints: spots.map((spot, id) => ({ ...spot, id })) });
  await touch('touchStart', at(0).slice(0, 1));
  await touch('touchStart', at(0));
  for (let step = 1; step <= STEPS; step++) {
    await touch('touchMove', at(step / STEPS));
    await game.page.waitForTimeout(40);
  }
  // held still for a moment: a finger that leaves in full swing would let the picture turn on
  await game.page.waitForTimeout(400);
  await touch('touchMove', at(1));
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await hand.detach();
  expect(await game.page.evaluate(() => visualViewport!.scale), 'the fingers move the camera, not the page').toBe(1);
}
const STEPS = 12;

/** times: 1.3 = everything looks so much larger. The scene stops where it wants. `height` = where on the screen, 0 = top. */
export async function closer(game: Game, times: number, height = 0.3): Promise<void> {
  const { width, height: whole } = game.page.viewportSize()!;
  const begin = Math.min(width, 440) * (times > 1 ? 0.16 : 0.34);
  await fingers(game, (share) => {
    const away = begin * times ** share;
    return [-1, 1].map((side) => ({ x: width / 2 + side * away, y: whole * height }));
  });
}

/** Points that one finger pulls the picture to the right (and down). */
export async function pull(game: Game, points: number, down = 0, height = 0.3): Promise<void> {
  const { width, height: whole } = game.page.viewportSize()!;
  await fingers(game, (share) => [{ x: width / 2 + points * (share - 0.5), y: whole * height + down * (share - 0.5) }]);
}
