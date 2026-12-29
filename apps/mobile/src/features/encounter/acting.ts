/** How a sticker acts its feeling. The same moves that the body makes on the stage, and that Wick talks about in encounter.hint. */
import type { MoodId } from '@game/core';

/** Shares of its own size, and degrees. */
export interface Pose {
  x: number;
  y: number;
  turn: number;
  wide: number;
  high: number;
}

/** Every little scene fits into it without a rest, so that the end meets the beginning. */
export const ACTING_S = 60;

/** 0 before `from`, 1 after `to`, soft in between. */
const over = (t: number, from: number, to: number): number => {
  'worklet';
  const share = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return share * share * (3 - 2 * share);
};
/** Rises, stays and falls again. */
const during = (t: number, from: number, to: number, edge: number): number => {
  'worklet';
  return over(t, from, from + edge) - over(t, to - edge, to);
};

/** What it does `seconds` after the beginning. */
export function poseOf(mood: MoodId, seconds: number): Pose {
  'worklet';
  const pose = { x: 0, y: 0, turn: 0, wide: 1, high: 1 };
  if (mood === 'grumpy') {
    // stomp, stomp, stomp, and it shakes its head
    const t = seconds % 4;
    const stomp = t < 1.5 ? Math.abs(Math.sin(t * Math.PI * 2)) : 0;
    pose.y = -0.09 * stomp;
    pose.high = 1 + 0.03 * stomp - (t < 1.5 ? 0.03 : 0);
    pose.turn = during(t, 1.9, 3.3, 0.2) * Math.sin(t * 13) * 7;
  } else if (mood === 'gloomy') {
    // one long sigh, and everything sinks
    const t = seconds % 5;
    const breath = during(t, 0, 2, 0.9);
    const sunk = during(t, 1.4, 5, 0.9);
    pose.high = 1 + 0.05 * breath - 0.09 * sunk;
    pose.wide = 1 + 0.03 * sunk;
    pose.y = 0.05 * sunk;
    pose.turn = -7 * sunk;
  } else if (mood === 'shy') {
    // away, a peek, away again
    const t = seconds % 5;
    const away = 1 - during(t, 2, 3.4, 0.35);
    pose.x = 0.12 * away;
    pose.wide = 1 - 0.24 * away;
    pose.turn = 8 * away;
  } else if (mood === 'scared') {
    const t = seconds % 3;
    pose.x = Math.sin(seconds * 44) * (0.008 + 0.012 * during(t, 0.6, 1.8, 0.2));
    pose.high = 0.96;
    pose.wide = 0.97;
  } else if (mood === 'silly') {
    // like jelly
    const wave = Math.sin(seconds * Math.PI * 2);
    pose.turn = Math.sin(seconds * Math.PI) * 9;
    pose.wide = 1 + wave * 0.05;
    pose.high = 1 - wave * 0.05;
  } else if (mood === 'jumpy') {
    const up = Math.abs(Math.sin((seconds * Math.PI) / 0.6));
    pose.y = -0.17 * up;
    pose.high = 0.93 + 0.09 * up;
    pose.wide = 1.05 - 0.06 * up;
  } else if (mood === 'curious') {
    // leans this way, leans that way
    const t = seconds % 4;
    const side = during(t, 0, 1.9, 0.5) - during(t, 2, 3.9, 0.5);
    pose.x = 0.07 * side;
    pose.turn = 13 * side;
  } else {
    // sleepy: down, and down, and oh, up again
    const t = seconds % 4;
    const nod = over(t, 0.2, 3.2) - over(t, 3.2, 3.45);
    pose.turn = 15 * nod;
    pose.y = 0.05 * nod - 0.05 * during(t, 3.25, 3.7, 0.2);
  }
  return pose;
}
