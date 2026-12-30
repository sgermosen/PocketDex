/** Jumpy: a ring closes around two feet. A touch when it fits, and it hops. */
import { TAPS } from '../numbers.ts';
import type { Model, Timed } from './model.ts';

export type Grade = 'great' | 'good' | 'soft';
export interface Taps extends Timed {
  steps: number;
  /** Seconds between two hops. The first one comes after the same time. */
  gap: number;
  /** Seconds in which the ring closes. */
  closes: number;
  great: number;
  good: number;
  /** The best touch of every hop, 0 = none. */
  hops: readonly number[];
  /** Until then it is in the air. */
  lands: number;
  last: { grade: Grade; hop: number; count: number } | null;
}

/** The newest ring, and how far it has closed: 0 = just begun, 1 = it fits, more = it is over. Below 0 there is none yet. */
export function ringAt(time: number, gap: number, closes: number, steps: number): { hop: number; closed: number } {
  'worklet';
  const hop = Math.min(steps - 1, Math.max(0, Math.floor((time + closes) / gap) - 1));
  return { hop, closed: 1 + (time - (hop + 1) * gap) / closes };
}

export const tippyTap: Model<Taps, 'tap'> = {
  calmIsBig: true,
  // a ring closes in silence, four dots count aloud
  readerIsBig: true,
  begin: ({ seconds, steps, speed, tolerance }, _rng, big) => {
    const wider = tolerance * (big ? TAPS.wider : 1);
    return {
      time: 0,
      steps,
      gap: seconds / (steps + 1),
      closes: TAPS.closes / speed,
      great: TAPS.great.within * wider,
      good: TAPS.good.within * wider,
      hops: Array.from({ length: steps }, () => 0),
      lands: 0,
      last: null,
    };
  },
  advance: (state, ms) => ({ ...state, time: state.time + ms / 1000 }),
  touch: (state) => {
    if (state.time < state.lands) return state;
    const { time, gap, closes, steps, hops } = state;
    const hop = Math.min(steps - 1, Math.max(0, Math.round(time / gap) - 1));
    const off = Math.abs(time - (hop + 1) * gap);
    const grade: Grade = off <= state.great ? 'great' : off <= state.good ? 'good' : 'soft';
    const count = (state.last?.count ?? 0) + 1;
    const next: Taps = { ...state, lands: time + TAPS.air, last: { grade, hop, count } };
    // no ring to be seen: a hop just for fun
    if (off > closes) return next;
    const worth = grade === 'soft' ? TAPS.soft : TAPS[grade].worth;
    return { ...next, hops: hops.map((best, i) => (i === hop ? Math.max(best, worth) : best)) };
  },
  share: ({ hops, steps }) => hops.filter((one) => one > 0).length / steps,
  score: ({ hops, steps }) => hops.reduce((sum, one) => sum + one, 0) / steps,
  finished: ({ hops, time, gap, steps, good }) => hops[steps - 1]! > TAPS.soft || time >= steps * gap + good,
};
