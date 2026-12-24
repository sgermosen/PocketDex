/** One clock for everything that moves. Sets register a function, the engine's game loop calls `run` once per frame. */
import type { Unsubscribe } from '../contracts/services.ts';

export interface Frame {
  /** Seconds since the last frame, never more than a tenth: after a hiccup things go on, they do not jump. */
  dt: number;
  /** Seconds since the stage was opened. */
  time: number;
}
type Step = (frame: Frame) => void;

const LONGEST = 0.1;

export function createLoop() {
  const steps = new Set<Step>();
  const frame: Frame = { dt: 0, time: 0 };
  let saved = 0;
  /** Shortest time between two frames in seconds, 0 = every frame of the screen. */
  let pace = 0;
  const watchers = new Set<(dt: number) => void>();
  return {
    frame: frame as Readonly<Frame>,
    onFrame(step: Step): Unsubscribe {
      steps.add(step);
      return () => void steps.delete(step);
    },
    /** Sees the true time of every frame, for measuring. */
    watch(watcher: (dt: number) => void): Unsubscribe {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    limit(framesPerSecond: number | null): void {
      // a little shorter than the frame, otherwise every other one would come too late
      pace = framesPerSecond ? 0.9 / framesPerSecond : 0;
    },
    run(dt: number): void {
      for (const watcher of watchers) watcher(dt);
      saved += dt;
      if (saved < pace) return;
      frame.dt = Math.min(LONGEST, saved);
      frame.time += frame.dt;
      saved = 0;
      for (const step of [...steps]) step(frame);
    },
  };
}
export type Loop = ReturnType<typeof createLoop>;
export const loop = createLoop();
