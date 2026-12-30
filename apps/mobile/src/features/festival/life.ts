/** How the parts of a print move: a formula of the time, and nothing is remembered between two frames. */
import type { Life } from './prints/print.ts';

/** Everything repeats whole times in one loop. So nobody sees where it begins again. */
export const LOOP_MS = 24_000;

export interface State {
  /** Degrees. */
  turn: number;
  wide: number;
  high: number;
  /** Points of the sheet, below is positive. */
  up: number;
  alpha: number;
  /** How much of its way it has gone, 0-1. */
  way: number;
}

/** `time` = 0-1 through the loop, `after` = where this part begins, `joy` = 0-1 when somebody has touched the picture. */
export function stateOf(life: Life, time: number, after: number, joy: number): State {
  'worklet';
  const state: State = { turn: 0, wide: 1, high: 1, up: 0, alpha: 1, way: 0 };
  const wave = (times: number, shift = 0): number => Math.sin((time * times + after + shift) * 2 * Math.PI);
  const part = (times: number): number => (((time * times + after) % 1) + 1) % 1;
  switch (life) {
    case 'sway':
      state.turn = wave(6) * (1.3 + joy * 3.4);
      break;
    case 'flicker': {
      const high = wave(16) * 0.028 + wave(27, 0.3) * 0.022;
      state.high = 1 + high + joy * 0.09;
      state.wide = 1 - high * 0.7;
      state.turn = wave(11) * 1.5 + wave(19, 0.2) * 0.8;
      break;
    }
    case 'bob':
      state.up = wave(7) * (2.6 + joy * 5);
      break;
    case 'hop': {
      const now = part(16) / 0.62;
      if (now < 1) state.up = -Math.abs(Math.sin(now * 2 * Math.PI)) * (5 + joy * 9);
      break;
    }
    case 'turn':
      state.turn = time * 30 + joy * 15;
      break;
    case 'twinkle': {
      const light = wave(9);
      state.wide = 1 + light * 0.05 + joy * 0.12;
      state.high = state.wide;
      state.alpha = 0.86 + light * 0.14;
      break;
    }
    case 'stream':
      state.way = part(14);
      break;
    case 'pass':
    case 'rise': {
      state.way = part(10);
      state.alpha = Math.min(1, Math.sin(state.way * Math.PI) * 1.6);
      break;
    }
  }
  return state;
}
