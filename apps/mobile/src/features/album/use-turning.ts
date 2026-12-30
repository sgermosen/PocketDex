/** Turning the pages of a book with a finger or with an arrow. At any time there is one page on top, and at most one beneath it. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Course } from '../../ui/index.ts';
import { feel, follow, glide, useTheme } from '../../ui/index.ts';
import type { Now } from './turning.ts';
import { fallBack, goalOf, goesOver, goOver, land, lift } from './turning.ts';

const TURN_MS = 480;
/** Calm mode: one page fades into the other. */
const FADE_MS = 160;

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

  /**
   * Where the reader is going, known at once on the thread of the fingers. The next picture of the screen knows it as well, but on a slow
   * phone the next finger is there before it, and its touch was lost.
   */
  const aim = useSharedValue(first);
  /** The direction in which a finger pulls: 0 = nothing that turns a page. */
  const pull = useSharedValue(0);
  const course = useSharedValue<Course>({ way: 1, edge: 0 });
  /** A finger pulls sideways, but nobody knows yet which way. */
  const asked = useSharedValue(false);
  /** So many times an arrow or a bookmark has turned a page, and of so many the thread of the fingers knows. */
  const arrows = useRef(0);
  const heard = useSharedValue(0);

  // `known` = the arrows that the finger knew of. One that was touched just before is heard of only now, and it has taken the page out of the hand
  const lifted = (known: number, step: number): void => {
    if (known === arrows.current) return put(lift(latest.current, step, count));
    // a finger that still pulls takes the page that is there now. One that has gone already says so in a moment
    asked.value = true;
  };
  const wentOver = (step: number): void => {
    const change = goOver(latest.current);
    if (change === latest.current) return turnBy(step);
    feel.page();
    put(change);
  };
  const fellBack = (): void => put(fallBack(latest.current));
  const landed = (): void => put(land(latest.current));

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
    aim.value = to;
    heard.value = ++arrows.current;
    put({ at: from, next: to, by: 'arrow' });
  };
  /** From where the reader is going, and not from the last picture: that may be several touches old. */
  const turnBy = (step: number): void => turnTo(goalOf(latest.current) + step);
  // only now the page beneath is there
  const finish = useRef(landed);
  finish.current = landed;
  useEffect(() => {
    const { next, by } = now;
    if (next === null || by !== 'arrow') return;
    const done = (): void => finish.current();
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
  const drag = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-20, 20],
    // the way of the finger is counted from here: which direction it takes is only known at the next move
    onActivate: () => {
      'worklet';
      pull.value = 0;
      asked.value = true;
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      if (asked.value && translationX !== 0) {
        asked.value = false;
        const step = translationX < 0 ? 1 : -1;
        const goal = aim.value;
        if (goal + step < 0 || goal + step >= count) return;
        pull.value = step;
        page.value = goal;
        way.value = step;
        amount.value = 0;
        course.value = { way: 1, edge: 0 };
        scheduleOnRN(lifted, heard.value, step);
      }
      if (!pull.value) return;
      const pulled = -translationX * pull.value;
      course.value = follow(course.value, pulled);
      amount.value = Math.min(0.98, Math.max(0, pulled / (width * 0.85)));
    },
    onDeactivate: (event) => {
      'worklet';
      const step = pull.value;
      asked.value = false;
      if (!step) return;
      pull.value = 0;
      // whoever comes back quickly has changed their mind, however far the page has come
      if (!goesOver(course.value, event.velocityX, amount.value)) {
        amount.value = glide(0, calm, 'settle', fellBack);
        return;
      }
      aim.value = aim.value + step;
      scheduleOnRN(wentOver, step);
      const rest = Math.max(0.35, 1 - amount.value);
      amount.value = withTiming(
        1,
        { duration: calm ? FADE_MS : TURN_MS * rest, easing: Easing.out(Easing.quad) },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(landed);
        },
      );
    },
  });

  return {
    at,
    next,
    /** Where the reader is, or is going to be in a moment. */
    aim: goalOf(now),
    turnTo,
    turnBy,
    drag,
    turn: { page, amount, way } satisfies Turn,
    /** The finger has moved a page: this was no touch on a sticker. */
    isTurning: () => latest.current.next !== null,
  };
}
