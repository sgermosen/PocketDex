import type { ComponentRef, RefObject } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { View } from 'react-native';
import { Dimensions } from 'react-native';

export interface Size {
  width: number;
  height: number;
}
export interface Sized {
  ref: RefObject<ComponentRef<typeof View> | null>;
  onLayout(): void;
}

/**
 * How large a view is, in whole points. A view that sleeps keeps its last size.
 *
 *   const [{ width }, view] = useSize();
 *   return <View {...view}>{width ? <Picture width={width} /> : null}</View>;
 *
 * It asks, and does not only wait until it is told: an Android phone loses the report of a view that has just come when an animation moves
 * something in the same moment, and then it never comes. The report is still needed for a view that grows later, by itself.
 *
 * What it costs: one question to the phone each time its component draws itself, and one more when somebody else has found a new size. That is
 * nothing for what draws itself when something happens. A component that draws itself in every picture (a counter that runs, a finger that is
 * followed with useState) may not carry it: let the view around it ask, and move with a shared value.
 *
 * The answer is there before anybody sees the first picture, so nothing jumps from 0 to its size.
 */
export function useSize(): [Size, Sized] {
  const ref: Sized['ref'] = useRef(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const ask = (): void => {
    const { width, height } = sizeOf(ref.current);
    if (width || height) setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
  };
  useAskForSizes(ask);
  // what somebody draws with this size may make the paper around it higher, and the paper hears of it from nobody else
  useLayoutEffect(() => {
    if (size.width || size.height) everybodyAsks();
  }, [size]);
  return [size, { ref, onLayout: ask }];
}

/** Whole points, without what an animation does to it at this moment. 0 = it is not there, or it sleeps. */
export const sizeOf = (view: ComponentRef<typeof View> | null | undefined): Size => ({
  width: view?.offsetWidth ?? 0,
  height: view?.offsetHeight ?? 0,
});

/** For what needs more than a size: asks before every picture that its component draws, and when something around it has changed. */
export function useAskForSizes(ask: () => void): void {
  const latest = useRef(ask);
  latest.current = ask;
  useLayoutEffect(() => latest.current());
  useLayoutEffect(() => {
    const again = (): void => latest.current();
    asking.add(again);
    listen();
    // whoever sleeps has no size, and asks when it wakes up
    return () => void asking.delete(again);
  }, []);
}

const asking = new Set<() => void>();
let soon = false;
/** Once for everything that has changed in this moment, and before the next picture. */
function everybodyAsks(): void {
  if (soon) return;
  soon = true;
  queueMicrotask(() => {
    soon = false;
    for (const ask of [...asking]) ask();
  });
}

/** Until a quick phone has laid out everything, and until a slow one has. */
const SOON_MS = [300, 1200];
let timers: Array<ReturnType<typeof setTimeout>> = [];
/**
 * Something large has changed, and perhaps nobody who holds a size draws itself anew: the phone was turned or unfolded, or a finger has opened a
 * card deep inside of a page, and the page around it got longer. nav/Layer.tsx calls it after every touch.
 */
export function askAgainSoon(): void {
  for (const timer of timers) clearTimeout(timer);
  timers = SOON_MS.map((ms) => setTimeout(everybodyAsks, ms));
}

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  Dimensions.addEventListener('change', () => {
    everybodyAsks();
    askAgainSoon();
  });
}
