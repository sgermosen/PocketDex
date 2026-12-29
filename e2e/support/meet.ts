/**
 * Hands that draw a ribbon. For every screen with a <RibbonBoard>: the encounter, the welcome, the Glow-Up.
 *
 *   await drawRibbon(game, 'circle');
 *   await drawDuet(game, 'heart');
 */
import type { SealId, Vec2 } from '@game/core';
import { SEAL_PATHS } from '@game/core';
import { strandsOf } from '../../apps/mobile/src/meet/tracing.ts';
import type { Game } from './game.ts';
import { expect } from './game.ts';

/** Points around the square of the shape, as in apps/mobile/src/meet/glass.ts. */
const EDGE = 26;

/** From the square of the shape, 0-1, to points of the screen. */
async function places(game: Game): Promise<(p: Vec2) => Vec2> {
  const glass = game.page.getByTestId('ribbon-glass').filter({ visible: true });
  await expect(glass).toBeVisible();
  const box = await glass.boundingBox();
  if (!box) throw new Error('There is no glass to draw on');
  const size = box.width - EDGE * 2;
  return ({ x, y }) => ({ x: box.x + EDGE + x * size, y: box.y + EDGE + y * size });
}

/** Every second point is enough: a finger is not faster either. */
const steps = (line: readonly Vec2[]): Vec2[] => line.filter((_, i) => i % 2 === 0 || i === line.length - 1);

/** One finger draws a line of its own, for example only a part of the shape or a completely different one. */
export async function drawLine(game: Game, line: readonly Vec2[]): Promise<void> {
  const place = await places(game);
  const [first, ...rest] = steps(line).map(place);
  if (!first) return;
  const { mouse } = game.page;
  await mouse.move(first.x, first.y);
  await mouse.down();
  for (const { x, y } of rest) await mouse.move(x, y);
  await mouse.up();
}

/** One finger draws the whole ribbon. */
export const drawRibbon = (game: Game, seal: SealId): Promise<void> => drawLine(game, SEAL_PATHS[seal]);

/** Two people draw it together: each has one finger on the glass, and both move at the same time. Touches the button for two before. */
export async function drawDuet(game: Game, seal: SealId): Promise<void> {
  await game.page.getByTestId('ribbon-hands').filter({ visible: true }).click();
  await game.page.waitForTimeout(400);
  const place = await places(game);
  const fingers = strandsOf(seal, true).map((line) => steps(line).map(place));
  const at = (step: number) => fingers.map((line, id) => ({ ...line[Math.min(step, line.length - 1)]!, id }));
  const hand = await game.page.context().newCDPSession(game.page);
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0).slice(0, 1) });
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  const longest = Math.max(...fingers.map((line) => line.length));
  for (let step = 1; step < longest; step++)
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(step) });
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await hand.detach();
}
