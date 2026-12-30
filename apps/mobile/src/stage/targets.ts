/** Things on stage that can be touched. They tell where they are; the finger finds the nearest one. */
import { useEffect, useRef } from 'react';
import type { StageTap } from '../contracts/stage.ts';
import { cameraNow } from './camera/now.ts';
import type { Touchable } from './camera/shots.ts';
import { groundAt, pick, project } from './camera/shots.ts';
import { director } from './director.ts';
import type { V3 } from './math.ts';

interface Target extends Touchable {
  tap: StageTap;
  /** The set answers at once with a small movement, before the screen does anything. */
  onTap?: (() => void) | undefined;
}
const targets = new Set<() => Target | null>();
let ground: ((at: V3) => StageTap | null) | null = null;

export function tapAt(x: number, y: number): void {
  // on the globe somebody is always just arriving, so a tap does not wait until everything is loaded
  const { phase } = director.store.getState();
  if (phase === 'closing' || phase === 'building') return;
  const things = [...targets].map((read) => read()).filter((target) => target !== null);
  const hit = pick(x, y, things, cameraNow, cameraNow.screen);
  if (hit) {
    hit.onTap?.();
    director.tap(hit.tap);
    return;
  }
  const at = ground && groundAt(x, y, cameraNow, cameraNow.screen);
  const tap = at && ground?.(at);
  if (tap) director.tap(tap);
}

/** Everything that can be touched now, and where it is on the screen. */
export const touchables = (): Array<{ tap: StageTap; x: number; y: number }> =>
  [...targets].flatMap((read) => {
    const target = read();
    const spot = target && project(target.at, cameraNow, cameraNow.screen);
    return spot ? [{ tap: target.tap, x: spot.x, y: spot.y }] : [];
  });

/** `read` is asked when a finger comes down, so it may look at things that move. null = cannot be touched now. */
export function useTarget(read: () => Target | null): void {
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    const ask = (): Target | null => latest.current();
    targets.add(ask);
    return () => void targets.delete(ask);
  }, []);
}
/** What a tap on the bare ground means in this set. */
export function useGround(read: (at: V3) => StageTap | null): void {
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    const ask = (at: V3): StageTap | null => latest.current(at);
    ground = ask;
    return () => {
      if (ground === ask) ground = null;
    };
  }, []);
}
