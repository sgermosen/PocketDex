/** Grumpy: hold while the paper lantern grows, let go while it shrinks. Nobody can breathe too slowly here. */
import { BREATHS } from '../numbers.ts';
import type { Model, Timed } from './model.ts';
import { between } from './model.ts';

export interface Breaths extends Timed {
  steps: number;
  /** Seconds of one whole breath, and of its way in. */
  length: number;
  inward: number;
  grace: number;
  answer: number;
  big: boolean;
  holding: boolean;
  /** Somebody has held in this breath. */
  held: boolean;
  /** Seconds of this breath in which the finger did the right thing. */
  right: number;
  /** Big buttons: what the touches at the two changes of this breath are worth. */
  answers: { in: number; out: number };
  /** A touch shortly before a change belongs to the change. */
  early: boolean;
  /** One score for each breath that is over. */
  done: readonly number[];
}
export interface BreathInput {
  down: boolean;
}

/** Sums of many small times are never exact: this close to a change it has already happened. */
const TINY = 1e-6;

/** Where a breath is at this time. The picture asks as well, sixty times a second. */
export function breathAt(
  time: number,
  length: number,
  inward: number,
): { index: number; inhaling: boolean; way: number } {
  'worklet';
  const index = Math.floor((time + TINY) / length);
  const within = Math.max(0, time - index * length);
  const inhaling = within + TINY < inward;
  return { index, inhaling, way: inhaling ? within / inward : (within - inward) / (length - inward) };
}

/** Seconds of [from, to] that lie inside of [least, most]. */
const overlap = (from: number, to: number, least: number, most: number): number =>
  Math.max(0, Math.min(to, most) - Math.max(from, least));

const scoreOf = ({ held, right, length, grace, answers, big }: Breaths): number => {
  const byHolding = held ? between(right / (length - grace * 2), 0, 1) : 0;
  return Math.max(byHolding, big ? (answers.in + answers.out) / 2 : 0);
};

/** A part of the way that stays between two changes. */
function pass(state: Breaths, seconds: number): Breaths {
  const { time, length, inward, grace, holding } = state;
  const { index, inhaling } = breathAt(time, length, inward);
  const from = time - index * length;
  const [start, end] = inhaling ? [0, inward] : [inward, length];
  const counted = overlap(from, from + seconds, start + grace, end);
  const next: Breaths = {
    ...state,
    time: time + seconds,
    held: state.held || holding,
    right: state.right + (holding === inhaling ? counted : 0),
  };
  if (from + seconds < end - TINY) return next;
  // the change: what came a little too early counts for what begins now
  const answer = state.early ? 1 : 0;
  const change = index * length + end;
  if (inhaling) return { ...next, time: change, early: false, answers: { ...next.answers, out: answer } };
  return {
    ...next,
    time: change,
    early: false,
    held: false,
    right: 0,
    answers: { in: answer, out: 0 },
    done: [...state.done, scoreOf(next)],
  };
}

export const bigBreaths: Model<Breaths, BreathInput> = {
  begin: ({ seconds, steps, tolerance }, _rng, big) => {
    const length = Math.min(BREATHS.longest, (seconds - BREATHS.spare) / steps);
    return {
      time: 0,
      steps,
      length,
      inward: length * BREATHS.inward,
      grace: BREATHS.grace * tolerance,
      answer: BREATHS.answer * tolerance,
      big,
      holding: false,
      held: false,
      right: 0,
      answers: { in: 0, out: 0 },
      early: false,
      done: [],
    };
  },
  advance: (state, ms) => {
    let now = state;
    for (let left = ms / 1000; left > TINY && !bigBreaths.finished(now); ) {
      const { index, inhaling } = breathAt(now.time, now.length, now.inward);
      const change = index * now.length + (inhaling ? now.inward : now.length);
      const part = Math.min(left, change - now.time);
      now = pass(now, part);
      left -= part;
    }
    return now;
  },
  touch: (state, { down }) => {
    const next = { ...state, holding: down };
    if (!down) return next;
    const { index, inhaling } = breathAt(state.time, state.length, state.inward);
    const within = state.time - index * state.length;
    const [start, end] = inhaling ? [0, state.inward] : [state.inward, state.length];
    if (end - within <= BREATHS.early) return { ...next, early: true };
    const change = inhaling ? 'in' : 'out';
    if (state.answers[change]) return next;
    return {
      ...next,
      answers: { ...state.answers, [change]: within - start <= state.answer ? 1 : BREATHS.late },
    };
  },
  share: ({ done, steps }) => done.filter((score) => score > 0).length / steps,
  score: ({ done, steps }) => done.reduce((sum, one) => sum + one, 0) / steps,
  finished: ({ done, steps }) => done.length >= steps,
};
