/** Turning the pages of a book with a finger or with an arrow. At any time there is one page on top, and at most one beneath it. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feel, glide, useTheme } from '../../ui/index.ts';

/** So far, or with a flick, and it goes over by itself. Otherwise it falls back. */
const OVER = 0.35;
const FLICK = 600;
const TURN_MS = 480;
/** Calm mode: one page fades into the other. */
const FADE_MS = 160;

interface Now {
  /** The page on top. */
  at: number;
  /** The page that is coming. */
  next: number | null;
  /** hand = a finger holds the page and may change its mind; over = it goes over by itself; arrow = the same, from the beginning. */
  by: 'hand' | 'over' | 'arrow';
}
/** The page that somebody will see in a moment. */
const goalOf = ({ at, next, by }: Now): number => (next === null || by === 'hand' ? at : next);
export interface Turn {
  /** The page that is being turned. All others lie flat, also in the moment when the next one takes over. */
  page: SharedValue<number>;
  /** 0 = flat, 1 = turned over. */
  amount: SharedValue<number>;
  /** 1 = forwards, around the left edge; -1 = backwards, around the right one. */
  way: SharedValue<number>;
}

export function useTurning(first: number, count: number, width: number) {
  const { calm } = useTheme();
  const [now, setNow] = useState<Now>({ at: first, next: null, by: 'arrow' });
  const latest = useRef(now);
  const put = useCallback((change: Now): void => {
    latest.current = change;
    setNow(change);
  }, []);
  const page = useSharedValue(first);
  const amount = useSharedValue(0);
  const way = useSharedValue(1);

  /** The page that the finger has begun to pull, and its direction: 0 = nothing that turns a page. */
  const held = useSharedValue(first);
  const pull = useSharedValue(0);
  /** A finger pulls sideways, but nobody knows yet which way. */
  const asked = useSharedValue(false);

  // in all of these a quicker finger or arrow may have begun another turn in the meantime
  const isStill = (from: number, to: number): boolean => latest.current.at === from && latest.current.next === to;
  const land = (from: number, to: number): void => {
    if (isStill(from, to)) put({ at: to, next: null, by: 'arrow' });
  };
  const goOver = (from: number, to: number): void => {
    if (!isStill(from, to) || latest.current.by !== 'hand') return;
    feel.page();
    put({ at: from, next: to, by: 'over' });
  };
  const fallBack = (from: number, to: number): void => {
    if (isStill(from, to) && latest.current.by === 'hand') put({ at: from, next: null, by: 'arrow' });
  };
  const lift = (from: number, to: number): void => {
    if (goalOf(latest.current) === from) put({ at: from, next: to, by: 'hand' });
    else pull.value = 0;
  };

  /** To any page. Whoever drums on the arrow gets there just as fast as the finger. */
  const turnTo = (to: number): void => {
    const from = goalOf(latest.current);
    if (to === from || to < 0 || to >= count) return;
    feel.page();
    // a page that is half way there, in the hand or on its way back, goes on from where it is
    if (latest.current.next !== to || latest.current.at !== from) amount.value = 0;
    pull.value = 0;
    page.value = from;
    way.value = to > from ? 1 : -1;
    put({ at: from, next: to, by: 'arrow' });
  };
  // only now the page beneath is there
  const finish = useRef(land);
  finish.current = land;
  useEffect(() => {
    const { at, next, by } = now;
    if (next === null || by !== 'arrow') return;
    const done = (): void => finish.current(at, next);
    amount.value = withTiming(
      1,
      { duration: calm ? FADE_MS : TURN_MS, easing: Easing.inOut(Easing.quad) },
      (finished) => {
        'worklet';
        if (finished) scheduleOnRN(done);
      },
    );
  }, [now, calm, amount]);

  const { at, next } = now;
  const goal = goalOf(now);
  /** Whoever leafs quickly does not wait for the last page: it lies down as soon as the next one is pulled. */
  const free = next === null || now.by !== 'hand';
  const drag = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-20, 20],
    // the way of the finger is counted from here: which direction it takes is only known at the next move
    onActivate: () => {
      'worklet';
      pull.value = 0;
      asked.value = free;
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      if (asked.value && translationX !== 0) {
        asked.value = false;
        const step = translationX < 0 ? 1 : -1;
        if (goal + step < 0 || goal + step >= count) return;
        pull.value = step;
        held.value = goal;
        page.value = goal;
        way.value = step;
        amount.value = 0;
        scheduleOnRN(lift, goal, goal + step);
      }
      if (pull.value) amount.value = Math.min(0.98, Math.max(0, (-translationX * pull.value) / (width * 0.85)));
    },
    onDeactivate: (event) => {
      'worklet';
      const step = pull.value;
      asked.value = false;
      if (!step) return;
      pull.value = 0;
      const from = held.value;
      const to = from + step;
      // a flick back is a change of mind, however far the page has come
      const flick = -event.velocityX * step;
      if (flick < -FLICK || (amount.value < OVER && flick < FLICK)) {
        amount.value = glide(0, calm, 'settle', () => {
          'worklet';
          scheduleOnRN(fallBack, from, to);
        });
        return;
      }
      scheduleOnRN(goOver, from, to);
      const rest = Math.max(0.35, 1 - amount.value);
      amount.value = withTiming(
        1,
        { duration: calm ? FADE_MS : TURN_MS * rest, easing: Easing.out(Easing.quad) },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(land, from, to);
        },
      );
    },
  });

  return {
    at,
    next,
    /** Where the reader is, or is going to be in a moment. */
    aim: goal,
    turnTo,
    drag,
    turn: { page, amount, way } satisfies Turn,
    /** The finger has moved a page: this was no touch on a sticker. */
    isTurning: () => latest.current.next !== null,
  };
}
