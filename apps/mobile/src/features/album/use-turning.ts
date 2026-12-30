/** Turning the pages of a book with a finger or with an arrow. At any time there is one page on top, and at most one beneath it. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Course } from '../../ui/index.ts';
import { feel, follow, glide, useTheme } from '../../ui/index.ts';
import type { Finger, Now } from './turning.ts';
import { fallBack, goalOf, goesOver, goOver, land, leader, lift, pulledBy, START, stepOf } from './turning.ts';

const TURN_MS = 480;
/** Calm mode: one page fades into the other. */
const FADE_MS = 160;
/** A finger that has rested so long is not quick any more. A browser goes on telling the speed of its last move. */
const REST_MS = 250;

export interface Turn {
  /** The page that is being turned. All others lie flat, also in the moment when the next one takes over. */
  page: SharedValue<number>;
  /** 0 = flat, 1 = turned over. */
  amount: SharedValue<number>;
  /** 1 = forwards, around the left edge; -1 = backwards, around the right one. */
  way: SharedValue<number>;
  /** From how far away somebody looks. A larger book is looked at from further away, otherwise its page flies over half of a tablet. */
  distance: number;
}

/** The page that a finger has in its hand. */
interface Held {
  finger: number;
  step: 1 | -1;
  course: Course;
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
  const held = useSharedValue<Held | null>(null);
  /** All that touch the book. There may be a thumb that holds the phone, or the other hand that is already pulling the next page. */
  const fingers = useSharedValue<Finger[]>([]);
  /** It is a pull, and no tap. */
  const pulls = useSharedValue(false);
  /** An arrow has taken the page out of the hand, and turns it. The finger that held it has had its page. */
  const hadIts = useSharedValue(false);
  /** How quick the last move was, and when. */
  const speed = useSharedValue(0);
  const moved = useSharedValue(0);
  /** So many times an arrow or a bookmark has turned a page, and of so many the thread of the fingers knows. */
  const arrows = useRef(0);
  const heard = useSharedValue(0);

  // `known` = the arrows that the finger knew of. One that was touched just before is heard of only now, and it has taken the page out of the hand
  const lifted = (known: number, step: number): void => {
    if (known === arrows.current) return put(lift(latest.current, step, count));
    // a finger that still pulls takes the page that is there then. One that has gone already says so in a moment
    hadIts.value = false;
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
    held.value = null;
    hadIts.value = true;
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
  const take = (finger: number, step: 1 | -1): void => {
    'worklet';
    const goal = aim.value;
    if (goal + step < 0 || goal + step >= count) return;
    held.value = { finger, step, course: { way: 1, edge: 0 } };
    page.value = goal;
    way.value = step;
    amount.value = 0;
    scheduleOnRN(lifted, heard.value, step);
  };
  const follows = (): void => {
    'worklet';
    if (!pulls.value || hadIts.value) return;
    const mine = held.value?.finger;
    const finger = mine === undefined ? leader(fingers.value) : fingers.value.find(({ id }) => id === mine);
    if (!finger) return;
    // whoever comes back beyond the place where it began wants the page on the other side
    const step = stepOf(finger);
    if (step && step !== held.value?.step) take(finger.id, step);
    if (!held.value) return;
    const pulled = pulledBy(finger, held.value.step);
    held.value = { ...held.value, course: follow(held.value.course, pulled) };
    amount.value = Math.min(0.98, Math.max(0, pulled / (width * 0.85)));
  };
  /** The page goes over, or lies down again. */
  const letGo = (quick: number, takenAway: boolean): void => {
    'worklet';
    if (!held.value) return;
    const { step, course } = held.value;
    held.value = null;
    const rests = performance.now() - moved.value > REST_MS;
    // whoever comes back quickly has changed their mind, however far the page has come
    if (takenAway || !goesOver(course, rests ? 0 : quick, amount.value)) {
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
  };
  const drag = usePanGesture({
    activeOffsetX: [-START, START],
    failOffsetY: [-20, 20],
    // where each finger is. The gesture itself only knows the middle of all of them, and not what they did before it began
    onTouchesDown: ({ changedTouches }) => {
      'worklet';
      const fresh = changedTouches.map(({ id, x }) => ({ id, from: x, at: x }));
      hadIts.value = false;
      fingers.value = [...fingers.value.filter(({ id }) => !fresh.some((one) => one.id === id)), ...fresh];
    },
    onTouchesMove: ({ changedTouches }) => {
      'worklet';
      fingers.value = fingers.value.map((one) => ({
        ...one,
        at: changedTouches.find(({ id }) => id === one.id)?.x ?? one.at,
      }));
      moved.value = performance.now();
      follows();
    },
    onTouchesUp: ({ changedTouches }) => {
      'worklet';
      follows();
      const stay = fingers.value.filter(({ id }) => !changedTouches.some((one) => one.id === id));
      const mine = held.value?.finger;
      if (!stay.length || mine === undefined || stay.some(({ id }) => id === mine)) {
        fingers.value = stay;
        return;
      }
      // the others go on. They begin here: two fingers that have pulled together have pulled one page
      letGo(speed.value, false);
      fingers.value = stay.map(({ id, at }) => ({ id, from: at, at }));
    },
    onActivate: () => {
      'worklet';
      pulls.value = true;
      hadIts.value = false;
      follows();
    },
    onUpdate: ({ velocityX }) => {
      'worklet';
      speed.value = velocityX;
    },
    onDeactivate: ({ velocityX, canceled }) => {
      'worklet';
      // also a phone that goes back from its edge, or shows something else, takes the finger away. Nobody has let go then
      letGo(velocityX, canceled);
    },
    onFinalize: () => {
      'worklet';
      pulls.value = false;
      fingers.value = [];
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
    turn: { page, amount, way, distance: Math.max(1_500, width * 4) } satisfies Turn,
    /** The finger has moved a page: this was no touch on a sticker. */
    isTurning: () => latest.current.next !== null,
  };
}
