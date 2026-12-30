/** Scared and curious: something is shown, one after the other, and then it is repeated. Everybody can finish it, because the right one blinks after a while. */
import type { MiniGameSpec, Rng } from '@game/core';
import { ROW } from '../numbers.ts';
import type { Model, Timed } from './model.ts';

export interface Row extends Timed {
  seconds: number;
  /** What there is to choose from: lanterns 0 to choices - 1, or the four moves. */
  choices: number;
  /** What is shown and has to be repeated. */
  order: readonly number[];
  /** Seconds for one of them. */
  each: number;
  /** Seconds since the showing began, a small breath before it included. null = it is the child's turn. */
  showing: number | null;
  /** The showing that a child has asked for costs no time. */
  free: boolean;
  /** So many are repeated already. */
  at: number;
  /** So many of them at the first try. */
  right: number;
  /** Nobody has chosen another one at this place yet. */
  clean: boolean;
  /** Seconds since the last touch. */
  waits: number;
  /** The last touch, for its answer. `count` makes two that are the same different. */
  last: { choice: number; right: boolean; count: number } | null;
}
export type RowInput = { choose: number } | { again: true };

/** What can be seen now: place in the row and what stands there. null = a pause, or it is the child's turn. */
export function shown({ showing, at, order, each }: Row): { place: number; choice: number } | null {
  if (showing === null || showing < ROW.breath) return null;
  const time = (showing - ROW.breath) / each;
  const place = at + Math.floor(time);
  if (place >= order.length || time % 1 > ROW.lit) return null;
  return { place, choice: order[place]! };
}

/** The one that is wanted now, as soon as it is time for a hint. null = no hint. */
export const hint = ({ showing, at, order, clean, waits }: Row): number | null =>
  showing === null && at < order.length && (!clean || waits >= ROW.help) ? order[at]! : null;

/** Somebody has repeated it already. What was right stays right, whatever is touched afterwards. */
export const repeated = ({ order, at }: Row, choice: number): boolean => order.slice(0, at).includes(choice);

const rowModel = (begin: (spec: MiniGameSpec, rng: Rng, big: boolean) => Row): Model<Row, RowInput> => ({
  beginsAtOnce: () => true,
  begin,
  advance: (state, ms) => {
    const s = ms / 1000;
    if (state.showing === null) return { ...state, time: state.time + s, waits: state.waits + s };
    const showing = state.showing + s;
    const over = showing >= ROW.breath + (state.order.length - state.at) * state.each;
    return {
      ...state,
      time: state.time + (state.free ? 0 : s),
      showing: over ? null : showing,
      free: state.free && !over,
      waits: 0,
    };
  },
  touch: (state, input) => {
    if (state.showing !== null || state.at >= state.order.length) return state;
    if ('again' in input) return { ...state, showing: 0, free: true };
    const { choose } = input;
    const right = choose === state.order[state.at];
    const last = { choice: choose, right, count: (state.last?.count ?? 0) + 1 };
    if (!right) return { ...state, last, clean: false, waits: 0 };
    return {
      ...state,
      last,
      at: state.at + 1,
      right: state.right + (state.clean ? 1 : 0),
      clean: true,
      waits: 0,
    };
  },
  share: ({ at, order }) => at / order.length,
  score: ({ right, order }) => right / order.length,
  finished: ({ at, order, time, seconds }) => at >= order.length || time >= seconds,
});

const start = { time: 0, showing: 0, free: false, at: 0, right: 0, clean: true, waits: 0, last: null };

/** Every lantern once. With big buttons at most four, and then a longer row comes back to some of them. */
export const nightLights = rowModel(({ seconds, steps, speed }, rng, big) => {
  const choices = big ? Math.min(ROW.mostLanterns, steps) : steps;
  const all = Array.from({ length: choices }, (_, i) => i);
  const order = rng.shuffle(all);
  // never the same one twice in a row: nobody could see that it was two
  while (order.length < steps) order.push(rng.pick(all.filter((one) => one !== order[order.length - 1])));
  return { ...start, seconds, choices, order, each: ROW.lantern / speed };
});

export const MOVES = ['up', 'right', 'down', 'left'] as const;

/** The move that a finger has made on its way so far. null = not far enough. */
export function swiped(dx: number, dy: number): number | null {
  'worklet';
  const [wide, high] = [Math.abs(dx), Math.abs(dy)];
  if (Math.max(wide, high) < ROW.swipe) return null;
  if (wide > high) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}

/** A little dance. The same move twice is fine, three times would be boring. */
export const copycat = rowModel(({ seconds, steps, speed }, rng) => {
  const all = MOVES.map((_, i) => i);
  const order: number[] = [];
  while (order.length < steps) {
    const [a, b] = order.slice(-2);
    order.push(rng.pick(a !== undefined && a === b ? all.filter((one) => one !== a) : all));
  }
  return { ...start, seconds, choices: all.length, order, each: ROW.move / speed };
});
