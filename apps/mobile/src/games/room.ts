/** Where everything has its place. Points of the box that the game fills, no React. */

export interface Spot {
  x: number;
  y: number;
}
export interface Box {
  /** Where the box begins in the window. */
  origin: Spot;
  width: number;
  height: number;
  /** The whole window, and what the phone itself needs at its upper and lower edge. */
  window: { width: number; height: number; above: number; below: number };
}
export interface Room {
  /** For effects that are drawn over the whole screen. */
  origin: Spot;
  /** The whole screen, seen from this box: night and Mist end nowhere. */
  screen: { left: number; top: number; width: number; height: number };
  width: number;
  height: number;
  /** The meeting has its round buttons in the two upper corners. Everything of the game begins below them. */
  top: number;
  /** The creature stands here. */
  middle: Spot;
  /** Where hands play: the lower third. */
  hands: { top: number; bottom: number; middle: Spot };
  /** All toys are drawn in this size: smaller on a small phone, larger on a tablet, which two people hold. */
  scale: number;
}

const CORNER = 72;
const EDGE = 12;
/** Hands need so much, also in a window that is lower than a phone. While a window gets smaller, the box still has its old size for a moment. */
const LEAST = 144;
/** The room that all measures of the games are made for. */
const USUAL = { width: 390, height: 690 };
/** Two lines of Wick need so much below the corners, and so much together with "That is enough" under them. Both lie above everything that plays. */
export const WORDS = 88;
export const HEAD = 156;

export const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

export function roomOf({ origin, width, height, window }: Box): Room {
  // a parent that keeps its own distance from the edges needs no second one
  const bottom = Math.round(Math.min(height, window.height - window.below - EDGE - origin.y));
  const top = clamp(bottom - LEAST, 0, Math.round((height * 2) / 3));
  return {
    origin,
    screen: { left: 0 - origin.x, top: 0 - origin.y, width: window.width, height: window.height },
    width,
    height,
    top: Math.max(0, window.above + CORNER - origin.y),
    middle: { x: width / 2, y: height / 2 },
    hands: { top, bottom, middle: { x: width / 2, y: (top + bottom) / 2 } },
    scale: clamp(Math.min(width / USUAL.width, height / USUAL.height), 0.76, 1.8),
  };
}
