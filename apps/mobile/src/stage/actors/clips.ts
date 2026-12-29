/**
 * Which clip a figure plays, and when it may change. The engine cannot blend two clips, so a loop is left where it began:
 * all loops start and end in the same pose. When that takes too long, or when somebody was tapped, the change is hidden
 * behind a quick squash of the whole body.
 */
import type { Clip as SceneClip } from '../../contracts/stage.ts';

/** The keeper knows one clip more than the creatures: sitting by the fire. */
export type Clip = SceneClip | 'sit';

export interface ClipOrders {
  play(name: string, loop: boolean): void;
  /** Hides a hard change. */
  squash(): void;
}
/** Longest wait for the end of a loop, in seconds. */
const PATIENCE = 0.9;
const LIKE: Partial<Record<Clip, Clip>> = {
  talk: 'happy',
  wave: 'happy',
  trick: 'happy',
  walk: 'idle',
  sleep: 'idle',
  misted: 'idle',
  happy: 'idle',
  sit: 'idle',
};

export function createClipPlayer(lengths: Record<string, number>, orders: ClipOrders) {
  /** A model that lacks a clip shows the nearest one. */
  const known = (clip: Clip): Clip => {
    let name: Clip = clip;
    while (!(name in lengths) && LIKE[name]) name = LIKE[name]!;
    return name;
  };
  let base: Clip = 'idle';
  let playing: Clip | null = null;
  let began = 0;
  let now = 0;
  /** End of a clip that runs only once. */
  let until: number | null = null;
  let changeAt: number | null = null;

  const start = (clip: Clip, loop: boolean): void => {
    playing = clip;
    began = now;
    changeAt = null;
    until = loop ? null : now + (lengths[clip] ?? 1);
    orders.play(clip, loop);
  };
  return {
    /** The model is there. Orders that came earlier were remembered, not played. */
    wake(): void {
      if (playing === null) start(base, true);
    },
    /** What it does as long as nothing else happens. */
    set(clip: Clip, hurry = false): void {
      base = known(clip);
      if (playing === null || until !== null || playing === base) return;
      const length = lengths[playing!] ?? 0;
      const left = length > 0 ? length - ((now - began) % length) : 0;
      if (hurry || left > PATIENCE) {
        if (left > 0.05) orders.squash();
        start(base, true);
      } else {
        changeAt = now + left;
      }
    },
    /** Once, right now; then back to what it did before. */
    once(clip: Clip): number {
      const name = known(clip);
      if (playing === null) return 0;
      orders.squash();
      start(name, false);
      return lengths[name] ?? 1;
    },
    step(time: number): void {
      now = time;
      if (until !== null && now >= until) start(base, true);
      else if (changeAt !== null && now >= changeAt) start(base, true);
    },
    get playing(): Clip | null {
      return playing;
    },
    get busy(): boolean {
      return until !== null;
    },
  };
}
export type ClipPlayer = ReturnType<typeof createClipPlayer>;
