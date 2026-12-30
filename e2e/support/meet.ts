/**
 * Hands that draw a ribbon, for every screen with a <RibbonBoard>: the encounter, the welcome, the Glow-Up. And time for pictures.
 *
 *   await drawRibbon(game, 'circle');
 *   await drawDuet(game, 'heart');
 *   await stopTime(game); await game.picture('true-colours'); await goOn(game);
 */
import type { SealId, Vec2 } from '@game/core';
import { SEAL_PATHS, strandsOf } from '@game/core';
import { EDGE } from '../../apps/mobile/src/meet/edge.ts';
import type { Game } from './game.ts';
import { expect } from './game.ts';

/** From the square of the shape, 0-1, to points of the screen. The pane moves with the window, so this waits until it stands still. */
export async function places(game: Game): Promise<(p: Vec2) => Vec2> {
  const glass = game.page.getByTestId('ribbon-glass').filter({ visible: true });
  await expect(glass).toBeVisible();
  // a tap waits for that by itself, a hand that draws has to be told: what has just come does not hear anybody for a blink
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  let box = await glass.boundingBox();
  await expect
    .poll(async () => {
      const before = JSON.stringify(box);
      await game.page.waitForTimeout(120);
      box = await glass.boundingBox();
      return JSON.stringify(box) === before;
    })
    .toBe(true);
  if (!box) throw new Error('There is no glass to draw on');
  const { x: left, y: top, width } = box;
  const size = width - EDGE * 2;
  return ({ x, y }) => ({ x: left + EDGE + x * size, y: top + EDGE + y * size });
}

/** Every second point is enough: a finger is not faster either. */
const steps = (line: readonly Vec2[]): Vec2[] => line.filter((_, i) => i % 2 === 0 || i === line.length - 1);

/**
 * One finger draws a line of its own, for example only a part of the shape or a completely different one. lifts: false = it stays on
 * the glass, until `game.page.mouse.up()`.
 */
export async function drawLine(game: Game, line: readonly Vec2[], { lifts = true } = {}): Promise<void> {
  const place = await places(game);
  const [first, ...rest] = steps(line).map(place);
  if (!first) return;
  const { mouse } = game.page;
  await mouse.move(first.x, first.y);
  await mouse.down();
  for (const { x, y } of rest) await mouse.move(x, y);
  if (lifts) await mouse.up();
}

/** One finger draws the whole ribbon. */
export const drawRibbon = (game: Game, seal: SealId): Promise<void> => drawLine(game, SEAL_PATHS[seal]);

/** Two people draw it together: each has one finger on the glass, and both move at the same time. Touches the button for two before. */
export async function drawDuet(game: Game, seal: SealId): Promise<void> {
  await game.page.getByTestId('ribbon-hands').filter({ visible: true }).click();
  await drawAtOnce(game, strandsOf(seal, true));
}

/** The thumb of the hand that holds the phone lies on the glass the whole time, and the other hand draws. */
export const drawBesideThumb = (game: Game, line: readonly Vec2[]): Promise<void> =>
  drawAtOnce(game, [[{ x: 0.02, y: 0.98 }], line]);

/** One finger after the other comes down, then all of them move at the same time. */
async function drawAtOnce(game: Game, lines: readonly (readonly Vec2[])[]): Promise<void> {
  const place = await places(game);
  const fingers = lines.map((line) => steps(line).map(place));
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

/** Below this a timer is not a beat: the app looks around, or something is being drawn. */
const BEAT_MS = 500;
/** Above this neither: the phone calls the server every 25 seconds, and a line that is silent for 75 is closed. Six pictures can take longer. */
const LONGEST_BEAT_MS = 21_000;

/**
 * Beats that end by themselves last so many times longer from now on, also those that have begun since the first call. What moves keeps
 * its speed. 1 = as in the game.
 */
export const takeTime = (game: Game, times: number): Promise<void> =>
  game.page.evaluate(
    ([longer, beat, longest]) => {
      const page = window as unknown as { clock?: { longer: number } };
      if (page.clock) {
        page.clock.longer = longer;
        return;
      }
      const clock = { longer };
      page.clock = clock;
      const start = window.setTimeout.bind(window);
      const end = window.clearTimeout.bind(window);
      /** A beat is a chain of short timers. The first one gives it its name, this is the one that runs now. */
      const running = new Map<number, number>();
      const later = (then: () => void, ms = 0, ...rest: unknown[]): number => {
        if (ms < beat || ms > longest) return start(then, ms, ...rest) as unknown as number;
        let left = ms;
        let before = performance.now();
        const look = (): void => {
          const now = performance.now();
          left -= (now - before) / clock.longer;
          before = now;
          if (left > 0) return void running.set(name, start(look, Math.min(50, left)) as unknown as number);
          running.delete(name);
          (then as (...all: unknown[]) => void)(...rest);
        };
        const name = start(look, 50) as unknown as number;
        running.set(name, name);
        return name;
      };
      window.setTimeout = later as unknown as typeof window.setTimeout;
      window.clearTimeout = ((name?: number) => {
        end(running.get(name ?? -1) ?? name);
        running.delete(name ?? -1);
      }) as typeof window.clearTimeout;
    },
    [times, BEAT_MS, LONGEST_BEAT_MS] as const,
  );

/**
 * Time for pictures in both languages: no beat ends by itself until goOn(), and then each one runs on from where it was. To stop in the
 * middle of a beat, call goOn() once before it begins.
 */
export const stopTime = (game: Game): Promise<void> => takeTime(game, Number.POSITIVE_INFINITY);
export const goOn = (game: Game): Promise<void> => takeTime(game, 1);
/** Stops the time as soon as this appears. A busy machine answers a test seconds later, and the beat would be over by then. */
export async function stopTimeAt(game: Game, id: string): Promise<void> {
  await goOn(game);
  await game.page.evaluate((id) => {
    const { clock } = window as unknown as { clock: { longer: number } };
    const eye = new MutationObserver(() => {
      if (!document.querySelector(`[data-testid="${id}"]`)) return;
      eye.disconnect();
      clock.longer = Number.POSITIVE_INFINITY;
    });
    eye.observe(document.body, { childList: true, subtree: true });
  }, id);
}
