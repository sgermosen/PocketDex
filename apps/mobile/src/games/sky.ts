/** Where the bubbles are. The picture and the finger ask the same function, so a finger never misses what an eye sees. No React. */
import type { Line } from './hanging.ts';
import type { Bubble } from './models/tickle-bubbles.ts';
import type { Room, Spot } from './room.ts';
import { HEAD } from './room.ts';

export interface Sky {
  /** Width of a bubble, and how near a finger has to come to its middle. */
  size: number;
  reach: number;
  /** Rising bubbles: from below the lower edge up to Wick, with a small sway. None flies behind "That is enough": whoever chases it would end the game. */
  left: number;
  wide: number;
  from: number;
  to: number;
  sway: number;
  /** Bubbles that stay: three places side by side. */
  places: readonly Spot[] | null;
  /** A line of small lights along the lower edge. */
  line: Line;
  bulb: number;
}

const EDGE = 8;
const REACH = 560;
const LINE = 16;

export function sky(steps: number, fixed: boolean, { width, height, top, hands, scale }: Room): Sky {
  const wide = Math.min(width, REACH * Math.max(1, scale)) - EDGE * 2;
  const line = { y: hands.bottom - LINE, sag: 7 };
  const bulb = Math.round(Math.min(17 * Math.max(0.9, scale), (wide + EDGE) / steps - 1));
  if (fixed) {
    const room = line.y - bulb - hands.top;
    const size = Math.floor(Math.min(112 * scale, room, wide / 3 - 4));
    const places = [0.5, 1.5, 2.5].map((slot) => ({
      x: (width - wide) / 2 + (wide / 3) * slot,
      y: hands.top + room / 2,
    }));
    return { size, reach: wide / 6, left: 0, wide: 0, from: 0, to: 0, sway: 0, places, line, bulb };
  }
  const size = Math.round(Math.max(68, 90 * scale));
  const sway = 14;
  const left = size / 2 + sway + 2;
  return {
    size,
    // small thumbs hit what they do not cover quite
    reach: Math.max(44, size * 0.66),
    left,
    wide: width - left * 2,
    from: height + size * 0.5,
    to: Math.min(top + HEAD + size * 0.5, hands.top),
    sway,
    places: null,
    line,
    bulb,
  };
}

/** Middle of a bubble. */
export function bubbleAt(
  { id, born, life, x }: Bubble,
  time: number,
  { left, wide, from, to, sway, places }: Sky,
): Spot {
  'worklet';
  const place = places?.[x];
  if (place) return place;
  const way = (time - born) / life;
  return { x: left + x * wide + Math.sin(way * 6 + id * 2.1) * sway, y: from + (to - from) * way };
}

/**
 * The bubble under a finger. The nearest one, when there are two. Small hands also slide from one to the next: that pops what laughs, and
 * only a finger that comes down on it means the one with a cold.
 */
export function touchedBubble(
  air: readonly Bubble[],
  finger: Spot,
  time: number,
  place: Sky,
  slides = false,
): Bubble | null {
  let found: Bubble | null = null;
  let least = place.reach;
  for (const bubble of air) {
    if (slides && bubble.cold) continue;
    const at = bubbleAt(bubble, time, place);
    const far = Math.hypot(at.x - finger.x, at.y - finger.y);
    if (far > least) continue;
    least = far;
    found = bubble;
  }
  return found;
}
