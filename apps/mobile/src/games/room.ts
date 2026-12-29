/** Where everything has its place. Points of the box that the game fills, no React. */

export interface Spot {
  x: number;
  y: number;
}
export interface Box {
  /** Where the box begins on the screen. */
  origin: Spot;
  width: number;
  height: number;
  /** What the phone itself needs at the upper and lower edge of this box. */
  above: number;
  below: number;
}
export interface Room {
  /** For effects that are drawn over the whole screen. */
  origin: Spot;
  width: number;
  height: number;
  /** The meeting has its round buttons in the two upper corners. Everything of the game begins below them. */
  top: number;
  /** The creature stands here. */
  middle: Spot;
  /** Where hands play: the lower third. */
  hands: { top: number; bottom: number; middle: Spot };
  /** All toys are drawn in this size: smaller on a small phone, larger on a tablet. */
  scale: number;
}

const CORNER = 72;
const EDGE = 12;
/** The phone that all measures of the games are made for. */
const USUAL = { width: 390, height: 760 };

const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

export function roomOf({ origin, width, height, above, below }: Box): Room {
  const top = Math.round((height * 2) / 3);
  const bottom = Math.round(height - below - EDGE);
  return {
    origin,
    width,
    height,
    top: above + CORNER,
    middle: { x: width / 2, y: height / 2 },
    hands: { top, bottom, middle: { x: width / 2, y: (top + bottom) / 2 } },
    scale: clamp(Math.min(width / USUAL.width, height / USUAL.height), 0.76, 1.4),
  };
}
