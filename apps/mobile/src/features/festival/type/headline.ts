/**
 * Sets the name of a festival the way printers of fair posters did: in wooden capitals, line by line, and every line fills the whole width. Small
 * words ("of", "de las") are cast in one piece, small and between two bars, and stand beside the word that they belong to.
 */
import { LETTERS } from './letters.ts';

/** How the lines are bent: a dome, a wave, larger towards the end, letters that hop, or straight. */
export type Bend = 'dome' | 'wave' | 'rise' | 'hop' | 'straight';

export interface Headline {
  /** The highest point: 0 or a little above, because round letters reach over their line. */
  top: number;
  /** From there to the lowest point. */
  height: number;
  /** Path data of all letters. */
  letters: string;
  /** Path data of the bars at the small words. */
  bars: string;
  /** Places beside a line that is too short to fill the width, and beside a dome: something small fits in there. */
  free: { x: number; y: number; size: number }[];
}

const SMALL_WORDS = new Set(
  'A AN AND AT BY FOR FROM IN OF ON OR THE TO WITH AL COMO CON DE DEL E EL EN LA LAS LO LOS O PARA POR SU TU UN UNA Y'.split(
    ' ',
  ),
);
/** Height of a capital in units of the font. */
const CAPITAL = 617;
const WORD_GAP = 190;
const SMALL_GAP = 95;
const BAR = 58;
/** Wood can be cut a little narrower or wider than the letter of a book, but not much. */
const NARROW = 0.76;
const WIDE = 1.3;
/** Between two lines, as a share of their height. */
const LEADING = 0.17;
const MOST_LINES = 3;

/** One big word with the small ones in front of it. */
interface Piece {
  small: string[];
  big: string;
}

/** Capitals only, and the apostrophe of a printer, also when an operator has typed the one of a keyboard. */
const wordsOf = (name: string): string[] => name.toUpperCase().replaceAll("'", '’').split(/\s+/).filter(Boolean);

function piecesOf(name: string): Piece[] {
  const words = wordsOf(name);
  const pieces: Piece[] = [];
  let small: string[] = [];
  for (const word of words) {
    if (SMALL_WORDS.has(word)) small.push(word);
    else {
      pieces.push({ small, big: word });
      small = [];
    }
  }
  // nothing but small words, or one at the end: then they are as big as the others
  return small.length ? [...pieces, ...small.map((big) => ({ small: [], big }))] : pieces;
}

/** Every way to break the pieces into lines, the order stays. */
function breaks(pieces: readonly Piece[], most: number): Piece[][][] {
  if (!pieces.length) return [[]];
  if (most === 1) return [[[...pieces]]];
  return pieces.flatMap((_, i) =>
    i + 1 === pieces.length
      ? [[[...pieces]]]
      : breaks(pieces.slice(i + 1), most - 1).map((rest) => [pieces.slice(0, i + 1), ...rest]),
  );
}

type Point = readonly [x: number, y: number];
/** Moves every point of path data that has only absolute M, L, Q and Z. */
const bent = (d: string, move: (x: number, y: number) => Point): string =>
  d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => {
    const [a, b] = move(Number(x), Number(y));
    return `${Math.round(a * 10) / 10} ${Math.round(b * 10) / 10}`;
  });

const known = (word: string): string[] => [...word].filter((letter) => LETTERS[letter]);
/** Can this name be set in wood? Letters of other alphabets were never cut. */
export const canBeSet = (name: string): boolean => {
  const letters = wordsOf(name).join('');
  return letters !== '' && [...letters].every((letter) => LETTERS[letter]);
};

interface Line {
  letters: string[];
  bars: string[];
  /** In units of the font. */
  from: number;
  to: number;
  /** How far an accent reaches above the capitals. */
  accent: number;
  /** Small words that do not begin the line: "Festival of Home" and then "Lights" sounds wrong. */
  torn: number;
}
function lineOf(pieces: readonly Piece[], hop: boolean): Line {
  const line: Line = { letters: [], bars: [], from: 0, to: 0, accent: 0, torn: 0 };
  let x = 0;
  let count = 0;
  const put = (word: string, left: number, size: number, foot: number, stretch = 1): number => {
    let at = left;
    for (const letter of known(word)) {
      const [advance, outline] = LETTERS[letter]!;
      const lean = hop && size === 1 ? (count++ % 2 ? 0.075 : -0.075) : 0;
      const lift = hop && size === 1 ? (count % 2 ? 26 : -26) : 0;
      const middle = advance / 2;
      const place = at;
      line.letters.push(
        bent(outline, (px, py) => [
          place + (middle + (px - middle) - (py + CAPITAL / 2) * lean) * size * stretch,
          foot + (py + (px - middle) * lean + lift) * size,
        ]),
      );
      at += advance * size * stretch;
    }
    return at;
  };
  const wide = (word: string): number => known(word).reduce((sum, letter) => sum + LETTERS[letter]![0], 0);
  for (const [i, { small, big }] of pieces.entries()) {
    if (i) x += WORD_GAP;
    if (i && small.length) line.torn++;
    if (small.length) {
      const size = small.length > 1 ? 0.42 : 0.5;
      const width = Math.max(...small.map((word) => wide(word) * size));
      const bar = (y: number): string => `M${x} ${y}L${x + width} ${y}L${x + width} ${y + BAR}L${x} ${y + BAR}Z`;
      if (small.length > 1)
        small.forEach((word, row) => {
          const foot = -CAPITAL * (1 - size) * (1 - row / (small.length - 1));
          put(word, x, size, foot, width / (wide(word) * size));
        });
      else {
        line.bars.push(bar(-CAPITAL + 6), bar(-BAR + 6));
        put(small[0]!, x, size, (-CAPITAL * (1 - size)) / 2);
      }
      x += width + SMALL_GAP;
    }
    x = put(big, x, 1, 0);
  }
  const points = [...line.letters, ...line.bars].flatMap((d) =>
    [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, px, py]): Point => [Number(px), Number(py)]),
  );
  line.from = Math.min(...points.map(([px]) => px));
  line.to = Math.max(...points.map(([px]) => px));
  // round letters reach a little over their line, and nobody sees it
  const above = -Math.min(...points.map(([, py]) => py)) - CAPITAL;
  line.accent = above > 60 ? above : 0;
  return line;
}

interface Placed {
  line: Line;
  high: number;
  /** Share of the width that it fills. */
  wide: number;
  /** Room above it: the gap, and an accent that is higher than the gap. */
  over: number;
  dome: number;
}
interface Setting {
  lines: Placed[];
  height: number;
  /** The smaller, the better. */
  fault: number;
}

/** The dome grows out of the first line, a third higher in the middle and a little lower at both ends. */
const DOME = 0.34;
const DOME_TOP = 0.72;

/** Gives every line the height that fills the width, and all of them together the height that is there. */
function fit(lines: readonly Line[], width: number, room: number, bend: Bend): Setting {
  /** So high it would be with letters as they are. */
  const own = lines.map(({ from, to }) => (width / (to - from)) * CAPITAL);
  const place = (scale: number): Setting => {
    const least = (room / lines.length) * 0.55;
    const set = lines.map((line, i): Placed => {
      const high = Math.min(own[i]! / NARROW, Math.max(own[i]! * scale, least));
      const dome = bend === 'dome' && i === 0 ? DOME : 0;
      const accent = line.accent * (high / CAPITAL) * (1 + dome * 0.6);
      const gap = i ? high * LEADING : 0;
      // an accent may reach into the gap, but not into the line above
      return { line, high, wide: Math.min(1, (WIDE * high) / own[i]!), over: Math.max(gap, accent + gap * 0.4), dome };
    });
    const height = set.reduce((all, { high, over, dome }) => all + over + high * (1 + dome * DOME_TOP), 0);
    return { lines: set, height, fault: 0 };
  };
  const first = place(1);
  const best = place(room / first.height);
  const heights = best.lines.map(({ high }) => high);
  const fault = best.lines.reduce(
    (all, { line, high, wide }, i) => {
      const stretch = own[i]! / high;
      return all + Math.abs(Math.log(stretch)) * (stretch < 1 ? 1.5 : 1) + (1 - wide) * 2.4 + line.torn * 0.4;
    },
    Math.abs(Math.log(best.height / room)) * 2 + Math.log(Math.max(...heights) / Math.min(...heights)) * 0.35,
  );
  return { ...best, fault };
}

/** `room` = the height that the name should have, more or less. */
export function headlineOf(
  name: string,
  { width, room, bend = 'dome' }: { width: number; room: number; bend?: Bend },
): Headline {
  const { lines, height } = breaks(piecesOf(name), MOST_LINES)
    .map((broken) =>
      fit(
        broken.map((pieces) => lineOf(pieces, bend === 'hop')),
        width,
        room,
        bend,
      ),
    )
    .reduce((a, b) => (b.fault < a.fault ? b : a));
  const wave = bend === 'wave' ? Math.min(...lines.map(({ high }) => high)) * 0.1 : 0;
  const letters: string[] = [];
  const bars: string[] = [];
  const free: Headline['free'] = [];
  let top = wave;
  let [highest, lowest] = [0, 0];
  for (const { line, high, wide, over, dome } of lines) {
    const span = width * wide;
    const left = (width - span) / 2;
    const across = span / (line.to - line.from);
    const down = high / CAPITAL;
    const foot = top + over + high * (1 + dome * DOME_TOP);
    const move = (x: number, y: number): Point => {
      const px = left + (x - line.from) * across;
      /** -1 at the left edge, 1 at the right one. */
      const u = (px / width) * 2 - 1;
      const py = foot + y * down * (dome ? 1 + dome * (DOME_TOP - u * u) : 1);
      const bow =
        bend === 'rise' ? height - (height - py) * (0.84 + 0.16 * u) : py + Math.sin((u + 1) * Math.PI) * wave;
      highest = Math.min(highest, bow);
      lowest = Math.max(lowest, bow);
      return [px, bow];
    };
    letters.push(...line.letters.map((d) => bent(d, move)));
    bars.push(...line.bars.map((d) => bent(d, move)));
    if (wide < 0.9) {
      const size = Math.min(high * 0.62, left - 8);
      for (const x of [left / 2 - 2, width - left / 2 + 2]) free.push({ x, y: foot - high / 2, size });
    }
    top = foot;
  }
  return {
    top: highest,
    height: Math.ceil(lowest - highest),
    letters: letters.join(''),
    bars: bars.join(''),
    free,
  };
}
