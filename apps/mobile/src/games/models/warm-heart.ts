/** Gloomy: a small cold heart that wants to be rubbed until it glows. */
import { HEART } from '../numbers.ts';
import type { Model, Timed } from './model.ts';

export interface Warmth extends Timed {
  steps: number;
  seconds: number;
  /** Points of rubbing for one step. */
  rub: number;
  /** Steps that are warm. */
  warm: number;
  /** Steps that may count right now. They come back with time: see `perSecond`. */
  ready: number;
  /** Seconds since the last touch. */
  rests: number;
}
export type WarmthInput = { rub: number } | { pat: true };

/** The last quarter of the heart that is full. It never gets cold again. */
const keeps = ({ warm, steps }: Warmth): number =>
  (Math.floor((warm / steps) * HEART.parts + 1e-9) * steps) / HEART.parts;

export const warmHeart: Model<Warmth, WarmthInput> = {
  begin: ({ seconds, steps, tolerance }) => ({
    time: 0,
    steps,
    seconds,
    rub: HEART.rub / tolerance,
    warm: 0,
    ready: 1,
    rests: 0,
  }),
  advance: (state, ms) => {
    const s = ms / 1000;
    const rests = state.rests + s;
    const cools = Math.min(s, Math.max(0, rests - HEART.coolsAfter)) * HEART.coolsPerSecond;
    return {
      ...state,
      time: state.time + s,
      rests,
      ready: Math.min(1, state.ready + s * HEART.perSecond),
      warm: Math.max(keeps(state), state.warm - cools),
    };
  },
  touch: (state, input) => {
    const counts = Math.min(state.ready, 'pat' in input ? 1 : input.rub / state.rub);
    return { ...state, rests: 0, ready: state.ready - counts, warm: Math.min(state.steps, state.warm + counts) };
  },
  share: ({ warm, steps }) => warm / steps,
  score: ({ warm, steps }) => warm / steps,
  finished: ({ time, seconds, warm, steps }) => warm >= steps - 1e-6 || time >= seconds,
};
