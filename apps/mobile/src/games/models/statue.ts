/** Shy: it peeks out of the Mist as long as nothing moves. */
import { STATUE } from '../numbers.ts';
import type { Model, Timed } from './model.ts';

export interface Spot {
  x: number;
  y: number;
}
export interface Statue extends Timed {
  steps: number;
  seconds: number;
  /** Seconds of one peek and of the pause after it. */
  peek: number;
  pause: number;
  /** Points that a finger may tremble. */
  still: number;
  /** true = hands off: it peeks while nobody touches the glass. */
  handsOff: boolean;
  /** Where the finger came to rest. null = no finger. */
  rests: Spot | null;
  /** hides = a pause, ducks = something has moved. */
  mood: 'hides' | 'peeks' | 'ducks';
  /** Seconds until it dares to look again. */
  waits: number;
  /** Seconds of this peek so far. */
  peeked: number;
  done: number;
}
export type StatueInput = { at: Spot } | { lift: true };

/** A finger that rests still is as good as no finger at all. */
const quiet = ({ handsOff, rests }: Statue): boolean => handsOff || rests !== null;

const scare = (state: Statue): Statue =>
  state.mood === 'hides' ? state : { ...state, mood: 'ducks', waits: STATUE.back };

export const statue: Model<Statue, StatueInput> = {
  beginsAtOnce: (big) => big,
  begin: ({ seconds, steps, tolerance }, _rng, big) => {
    const peek = (seconds * STATUE.peeks) / steps;
    return {
      time: 0,
      steps,
      seconds,
      peek,
      pause: peek * STATUE.pause,
      still: STATUE.still * tolerance,
      handsOff: big,
      rests: null,
      mood: 'hides',
      waits: big ? STATUE.back : 0,
      peeked: 0,
      done: 0,
    };
  },
  advance: (state, ms) => {
    const s = ms / 1000;
    const next: Statue = { ...state, time: state.time + s };
    if (state.mood !== 'peeks') {
      const waits = Math.max(0, state.waits - s);
      if (waits > 0 || !quiet(state)) return { ...next, waits };
      return { ...next, waits: 0, mood: 'peeks' };
    }
    const peeked = state.peeked + s;
    if (peeked < state.peek - 1e-9) return { ...next, peeked };
    return { ...next, peeked: 0, done: state.done + 1, mood: 'hides', waits: state.pause };
  },
  touch: (state, input) => {
    if ('lift' in input) {
      const next = { ...state, rests: null };
      return state.handsOff ? next : scare(next);
    }
    const { rests } = state;
    if (rests && Math.hypot(input.at.x - rests.x, input.at.y - rests.y) <= state.still) return state;
    const next = { ...state, rests: input.at };
    // the hand that comes to rest is what it was waiting for; with hands off it is a surprise
    return rests || state.handsOff ? scare(next) : next;
  },
  share: ({ done, peeked, peek, steps }) => Math.min(1, (done + peeked / peek) / steps),
  score: (state) => statue.share(state),
  finished: ({ done, steps, time, seconds }) => done >= steps || time >= seconds,
};
