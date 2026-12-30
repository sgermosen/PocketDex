/**
 * Fingers that tell the gesture the times of real ones: a point every 8 ms, however slow this computer is. The speed that the gesture reckons
 * from them is the same on every machine, and that speed is what these tests are about (apps/mobile/src/ui/course.ts).
 */
import type { Locator } from '@playwright/test';

/** What a finger does, and how many points it is away from the middle of the thing then. */
export type Touch = [finger: number, does: 'down' | 'move' | 'up' | 'cancel', right: number, down: number];

/** Several fingers on one thing. `rest` = so many milliseconds in which all of them lie still, before the first of them leaves the glass. */
export const fingers = (on: Locator, story: readonly Touch[], rest = 0): Promise<void> =>
  on.evaluate(
    async (one, { story, rest }) => {
      // a browser only holds on to fingers that are really there
      Object.assign(one, { setPointerCapture: () => {}, releasePointerCapture: () => {} });
      const { x, y, width, height } = one.getBoundingClientRect();
      const start = performance.now();
      let waited = 0;
      for (const [i, [pointerId, does, right, down]] of story.entries()) {
        const gone = does === 'up' || does === 'cancel';
        if (gone && rest && !waited) {
          waited = rest;
          await (window.letPass?.(rest) ?? new Promise((done) => setTimeout(done, rest)));
        }
        const place = { clientX: x + width / 2 + right, clientY: y + height / 2 + down };
        const about = { ...place, pointerId, buttons: gone ? 0 : 1, button: does === 'move' ? -1 : 0 };
        const kind = { pointerType: 'touch', isPrimary: pointerId === 1, bubbles: true };
        const event = new PointerEvent(`pointer${does}`, { ...about, ...kind });
        Object.defineProperty(event, 'timeStamp', { value: start + i * 8 + waited });
        // a finger belongs to what it has touched first, also when it has left it
        one.dispatchEvent(event);
        // the gesture tidies up behind itself, which takes no time
        if (gone) for (let tick = 0; tick < 5; tick++) await Promise.resolve();
      }
    },
    { story, rest },
  );

/**
 * One finger over the middle of something: `path` = how many points it is away from there, one after the other. The first one is the touch.
 * The gesture does not count the first point outside of the thing for its speed.
 */
export const slide = (
  on: Locator,
  along: 'x' | 'y',
  path: readonly number[],
  { rest = 0, end = 'up' }: { rest?: number; end?: 'up' | 'cancel' } = {},
): Promise<void> => {
  const at = (does: Touch[1], away: number): Touch => [
    1,
    does,
    ...(along === 'x' ? ([away, 0] as const) : ([0, away] as const)),
  ];
  const story = path.map((away, i) => at(i ? 'move' : 'down', away));
  return fingers(on, [...story, at(end, path.at(-1)!)], rest);
};
