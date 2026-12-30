/**
 * How a picture for the stores is put together: a line above, the app below, nothing covered and nothing cut. Pure: sizes, colours and words.
 * What draws it is shoot.ts.
 */

/** What the two stores ask for, in points of the app and pixels per point. */
export interface Shape {
  /** Width and height of the whole picture in points. */
  width: number;
  height: number;
  scale: number;
  /** Only these of the eight. */
  only?: readonly number[];
}
export const SHAPES = {
  iphone: { width: 440, height: 956, scale: 3 },
  ipad: { width: 1032, height: 1376, scale: 2 },
  play: { width: 540, height: 960, scale: 2 },
  // a phone that folds: open to both sides, open like a book, and closed. Google asks for one of each from April 2027
  'fold-square': { width: 840, height: 840, scale: 2, only: [2] },
  'fold-book': { width: 840, height: 1120, scale: 2, only: [4] },
  'fold-closed': { width: 600, height: 960, scale: 2, only: [3] },
} as const satisfies Record<string, Shape>;
export type ShapeName = keyof typeof SHAPES;

export const pixels = ({ width, height, scale }: Shape): { width: number; height: number } => ({
  width: Math.round(width * scale),
  height: Math.round(height * scale),
});

/** The line needs so much of the height. */
const BAND = 0.17;
/** Band and app in points. The app gets an even height, so that no scale leaves half a pixel. */
export function partsOf({ width, height }: Shape): { band: number; app: { width: number; height: number } } {
  const app = Math.floor((height * (1 - BAND)) / 2) * 2;
  return { band: height - app, app: { width, height: app } };
}

/** Breaks a line into at most two that are about equally long. A pause of the sentence is a better place than the exact middle. */
export function inTwo(line: string, longest = 16): string[] {
  const words = line.split(' ');
  if (line.length <= longest || words.length < 2) return [line];
  const ways = words.slice(1).map((_, i) => {
    const [first, second] = [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')];
    const pause = /[.,:?!]$/.test(first) ? 7 : 0;
    // nobody reads on after "the"
    const hangs = /(^| )\p{L}{1,2}$/u.test(first) ? 3 : 0;
    return { lines: [first, second], cost: Math.max(first.length, second.length) - pause + hangs };
  });
  return ways.reduce((best, way) => (way.cost < best.cost ? way : best)).lines;
}

/** Who of these has no model in the list that tools/bundle-assets.mjs has written? */
export const modelsMissingIn = (list: string, who: readonly string[]): string[] =>
  who.filter((id) => !list.includes(`/models/${id}.glb')`));

/** Letters as large as the band allows. `widest` = width of the longest line at a size of one point. */
export function letterSize(shape: Shape, lines: number, widest: number): number {
  const { band } = partsOf(shape);
  const side = Math.max(20, shape.width * 0.05);
  const byHeight = (band * 0.72) / (lines * LINE);
  const most = Math.min(band * 0.36, byHeight, shape.width * 0.105);
  return Math.floor(Math.min(most, (shape.width - side * 2) / widest) * 10) / 10;
}
/** Height of a line in letters. Baloo 2 has long tails, but two lines of it may stand close together. */
export const LINE = 1.02;

export type Colour = readonly [red: number, green: number, blue: number];
const part = (value: number): number => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const brightness = ([r, g, b]: Colour): number => 0.2126 * part(r) + 0.7152 * part(g) + 0.0722 * part(b);
/** 1 to 21, as WCAG counts it. */
export function contrast(a: Colour, b: Colour): number {
  const [dark, light] = [brightness(a), brightness(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
const between = (a: Colour, b: Colour, share: number): Colour =>
  [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * share)) as unknown as Colour;
export const css = (colour: Colour): string => `rgb(${colour.join(' ')})`;

const CREAM: Colour = [255, 246, 224];
const INK: Colour = [43, 37, 64];
const NIGHT: Colour = [23, 26, 58];
/** What is written has to be readable at arm's length. */
export const READABLE = 4.5;

/** The sky of the game after a warm day. */
const DUSK: Colour = [84, 88, 156];

/**
 * The band belongs to the time of day of the picture. `edge` is the colour of its uppermost pixels: over paper it stays paper and the letters are ink,
 * a blue sky just goes on, a little clearer and darker, and above the orange of an afternoon lies the blue of its evening. Orange made dark is only mud.
 */
export function bandOf(edge: Colour): { above: Colour; below: Colour; ink: Colour } {
  const [red, green, blue] = edge;
  const isPaper = Math.min(red, green, blue) > 200 && contrast(edge, INK) >= 9;
  if (isPaper) return { above: between(edge, CREAM, 0.4), below: edge, ink: INK };
  let below = blue >= red ? between(edge, DUSK, 0.5) : DUSK;
  for (let i = 0; i < 40 && contrast(below, CREAM) < READABLE; i++) below = between(below, NIGHT, 0.06);
  return { above: between(below, NIGHT, 0.5), below, ink: CREAM };
}
/** The app comes up from below like a page: only its two upper corners are round, and there is nothing but sky or paper in them. */
export const CORNER = 0.05;
