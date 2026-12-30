/** Time on stage. The engine that draws gives the beat; while there is none, a slow timer at least keeps the curtain going. */
import type { Unsubscribe } from '../contracts/services.ts';
import { director } from './director.ts';
import { loop } from './loop.ts';

/** Without a frame for so long there is no engine, or it does not start. */
const QUIET_MS = 300;
const BEAT_MS = 100;
/** After a long sleep things go on, they do not jump. */
const LONGEST_MS = 300;

let lastFrame = 0;
let lastStep = 0;

/** Every frame of the engine that is there. Things move only while somebody can see them; scene changes go on so that the next set is ready. */
export function tick({ dt }: { dt: number }): void {
  if (!Number.isFinite(dt)) return;
  const now = performance.now();
  // what the timer has already given is not given twice
  const ms = lastStep > lastFrame ? Math.min(dt * 1000, now - lastStep) : dt * 1000;
  lastFrame = now;
  lastStep = now;
  director.step(ms);
  if (!director.store.getState().covered) loop.run(dt);
}

/**
 * Only the director: nothing on stage moves without a picture. While the app is `away` everything waits for its return. An iPhone gives us
 * some more seconds in the background, and an engine that is built there knows nothing of that: it would draw, and the phone would end the app.
 */
export function keepGoing(away: () => boolean = () => false): Unsubscribe {
  lastStep = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    if (now - lastFrame < QUIET_MS) return;
    if (!away()) director.step(Math.min(now - lastStep, LONGEST_MS), false);
    lastStep = now;
  }, BEAT_MS);
  return () => clearInterval(timer);
}
