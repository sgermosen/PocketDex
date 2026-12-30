/**
 * A finger that tells the gesture the times of a real one: a point every 8 ms, however slow this computer is. The speed that the gesture reckons
 * from them is the same on every machine, and that speed is what these tests are about (apps/mobile/src/ui/course.ts).
 */
import type { Locator } from '@playwright/test';

/**
 * Slides over the middle of something: `path` = how many points it is away from there, one after the other. The first one is the touch.
 * The gesture does not count the first point outside of the thing for its speed.
 */
export const slide = (on: Locator, along: 'x' | 'y', path: readonly number[]): Promise<void> =>
  on.evaluate(
    async (one, { along, path }) => {
      const { x, y, width, height } = one.getBoundingClientRect();
      const [left, top] = [x + width / 2, y + height / 2];
      const start = performance.now();
      let moment = 0;
      const finger = (type: string, away: number, buttons: number): void => {
        const place = { clientX: left + (along === 'x' ? away : 0), clientY: top + (along === 'y' ? away : 0) };
        const button = type === 'pointermove' ? -1 : 0;
        const about = { ...place, buttons, button, pointerId: 1, pointerType: 'mouse', isPrimary: true };
        const event = new PointerEvent(type, { ...about, bubbles: true });
        Object.defineProperty(event, 'timeStamp', { value: start + moment++ * 8 });
        // a finger belongs to what it has touched first, also when it has left it
        one.dispatchEvent(event);
      };
      finger('pointerdown', path[0]!, 1);
      for (const away of path.slice(1)) finger('pointermove', away, 1);
      finger('pointerup', path.at(-1)!, 0);
      for (let tick = 0; tick < 5; tick++) await Promise.resolve();
    },
    { along, path },
  );
