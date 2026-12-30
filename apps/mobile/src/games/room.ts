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
  /** How much larger than usual somebody wants all letters. */
  letters?: number;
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
  /**
   * What Wick says and "That is enough" reach down to `bottom` and lie above everything that plays. below = in large letters his words need the
   * whole width: they stand below his face, and the button beside it.
   */
  head: { bottom: number; below: boolean };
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
/** A phone has room for his words if it is so many points wide for letters of the usual size: two lines beside his face, or two lines below it. */
const ROOMY = { beside: 285, below: 240 };
/** Two lines with the button below them, or his face with the button beside it and the paper around his words. */
const HEAD = { beside: 156, below: 104 };
const LINE = 24;
const LARGEST = 1.7;

export const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

function headOf(width: number, letters: number): Room['head'] {
  const roomy = width / letters;
  if (roomy >= ROOMY.beside) return { bottom: HEAD.beside, below: false };
  const lines = roomy >= ROOMY.below ? 2 : 3;
  return { bottom: HEAD.below + lines * LINE * Math.min(letters, LARGEST), below: true };
}

export function roomOf({ origin, width, height, window, letters = 1 }: Box): Room {
  // a parent that keeps its own distance from the edges needs no second one
  const bottom = Math.round(Math.min(height, window.height - window.below - EDGE - origin.y));
  const lowerThird = clamp(bottom - LEAST, 0, Math.round((height * 2) / 3));
  const top = Math.max(0, window.above + CORNER - origin.y);
  const { bottom: words, below } = headOf(window.width, letters);
  return {
    origin,
    screen: { left: 0 - origin.x, top: 0 - origin.y, width: window.width, height: window.height },
    width,
    height,
    top,
    head: { bottom: top + words, below },
    middle: { x: width / 2, y: height / 2 },
    hands: { top: lowerThird, bottom, middle: { x: width / 2, y: (lowerThird + bottom) / 2 } },
    scale: clamp(Math.min(width / USUAL.width, height / USUAL.height), 0.76, 1.8),
  };
}
