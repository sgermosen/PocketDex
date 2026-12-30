/** Sleepy: a cradle that wants to be rocked slowly. */
import { LULLABY } from '../numbers.ts';
import type { Model, Timed } from './model.ts';

export interface Lullaby extends Timed {
  steps: number;
  seconds: number;
  /** Seconds that one swing needs. */
  slow: number;
  swings: number;
  /** The way of the finger in one direction. null = no finger. */
  stroke: { way: number; back: number; time: number; counted: boolean } | null;
  /** Big buttons: the cushion that is next, and when the last one was touched. */
  cushion: 0 | 1;
  touched: number;
  /** How often somebody was too quick, as far as Wick has said something about it. */
  hasty: number;
  whispered: number;
}
export type LullabyInput = { move: number } | { lift: true } | { cushion: 0 | 1 };

const swing = (state: Lullaby): Lullaby => ({ ...state, swings: Math.min(state.steps, state.swings + 1) });
/** "Slowly...", but nobody hears it all the time, and never the half of it. */
const whisper = (state: Lullaby): Lullaby =>
  state.time - state.whispered < LULLABY.whispers ? state : { ...state, hasty: state.hasty + 1, whispered: state.time };

/** Long and slow enough. Counts in the middle of the way, so that the cradle answers while the finger is still moving. */
function weigh(state: Lullaby): Lullaby {
  const { stroke, slow } = state;
  if (!stroke || stroke.counted || Math.abs(stroke.way) < LULLABY.way || stroke.time < slow) return state;
  return swing({ ...state, stroke: { ...stroke, counted: true } });
}
/** The finger turns round or goes away. */
const ends = (state: Lullaby): Lullaby =>
  state.stroke && !state.stroke.counted && Math.abs(state.stroke.way) >= LULLABY.way ? whisper(state) : state;

export const lullaby: Model<Lullaby, LullabyInput> = {
  begin: ({ seconds, steps, tolerance }) => ({
    time: 0,
    steps,
    seconds,
    slow: LULLABY.slow / tolerance,
    swings: 0,
    stroke: null,
    cushion: 0,
    touched: -9,
    hasty: 0,
    whispered: LULLABY.first - LULLABY.whispers,
  }),
  advance: (state, ms) => {
    const s = ms / 1000;
    const { stroke } = state;
    return weigh({ ...state, time: state.time + s, stroke: stroke && { ...stroke, time: stroke.time + s } });
  },
  touch: (state, input) => {
    if ('lift' in input) return { ...ends(state), stroke: null };
    if ('cushion' in input) {
      if (input.cushion !== state.cushion) return state;
      if (state.time - state.touched < Math.max(state.slow, LULLABY.sways)) return whisper(state);
      return swing({ ...state, cushion: input.cushion === 0 ? 1 : 0, touched: state.time });
    }
    const { move } = input;
    const stroke = state.stroke ?? { way: 0, back: 0, time: 0, counted: false };
    if (stroke.way === 0 || Math.sign(move) === Math.sign(stroke.way) || move === 0)
      return weigh({ ...state, stroke: { ...stroke, way: stroke.way + move, back: 0 } });
    const back = stroke.back + move;
    // a hand trembles a little on its way
    if (Math.abs(back) < LULLABY.turns) return { ...state, stroke: { ...stroke, back } };
    return { ...ends(state), stroke: { way: back, back: 0, time: 0, counted: false } };
  },
  share: ({ swings, steps }) => swings / steps,
  score: ({ swings, steps }) => swings / steps,
  finished: ({ swings, steps, time, seconds }) => swings >= steps || time >= seconds,
};
