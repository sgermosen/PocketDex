/**
 * Does the question for a grown-up lie over this picture of a phone? .github/scripts/*-smoke.sh ask this after they have opened an invitation in the
 * finished app. Nobody can read the words of an app from outside on both systems, but its paper can be seen.
 *   node tools/question-in-picture.mjs smoke/4-invitation.png     says "card", "squeezed", "page" or "nothing"
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

/** `colours.paper` in apps/mobile/src/ui/theme/colours.ts, and how far the screen of a phone may be off. */
export const PAPER = [255, 247, 230];
const OFF = 8;
/** The card with its keys covers a third of a phone with paper, the fullest page of the welcome 5 %. */
const CARD = 0.2;
/** Beside the card one sees the veil. */
const EDGE = 0.05;
/** And above and below it: also on the lowest phone (667 points) a twentieth of the picture is free there. */
const FREE = 0.05;
/** Every fourth point of every fourth line is enough. */
const STEP = 4;

/** Each line of a PNG says from what its bytes are the difference: nothing, the left one, the upper one, both, or the nearest of three. */
const FROM = [
  () => 0,
  (left) => left,
  (_, up) => up,
  (left, up) => (left + up) >> 1,
  (left, up, corner) => {
    const toLeft = Math.abs(up - corner);
    const toUp = Math.abs(left - corner);
    const toCorner = Math.abs(left + up - 2 * corner);
    return toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
  },
];

/** Only what the pictures of phones are: whole lines from top to bottom, with or without transparency, 8 or 16 bit for a colour. */
export function readPng(file) {
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  const [bits, kind, , , woven] = file.subarray(24, 29);
  const colours = { 2: 3, 6: 4 }[kind];
  if (!colours || woven || !width || !height)
    throw new Error(`This is no picture of a phone (kind ${kind}, ${width} x ${height})`);
  const packed = [];
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at))
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT')
      packed.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  const lines = inflateSync(Buffer.concat(packed));
  const size = (colours * bits) / 8;
  const long = width * size;
  const bytes = Buffer.alloc(long * height);
  for (let y = 0; y < height; y++) {
    const from = FROM[lines[y * (long + 1)]];
    for (let x = 0; x < long; x++) {
      const at = y * long + x;
      const left = x < size ? 0 : bytes[at - size];
      const up = y ? bytes[at - long] : 0;
      const corner = y && x >= size ? bytes[at - long - size] : 0;
      bytes[at] = lines[at + y + 1] + from(left, up, corner);
    }
  }
  const at = (x, y) => [0, 1, 2].map((colour) => bytes[y * long + x * size + (colour * bits) / 8]);
  return { width, height, at };
}

/** The first of every few points from here to there. */
const some = (from, to) => Array.from({ length: Math.ceil((to - from) / STEP) }, (_, i) => from + i * STEP);

/**
 * "card" = the question. "page" = paper up to the edge: a page of the family is open, and nobody was asked. "squeezed" = the question, but from the upper
 * to the lower edge of the phone: a button in it has taken all the room, and its words are gone (Layout in apps/mobile/src/ui/controls/Toy.tsx).
 */
export function whatLiesThere({ width, height, at }) {
  const isPaper = (x, y) => at(x, y).every((colour, i) => Math.abs(colour - PAPER[i]) <= OFF);
  const share = (columns, lines) =>
    lines.reduce((paper, y) => paper + columns.filter((x) => isPaper(x, y)).length, 0) /
    (columns.length * lines.length);
  const [columns, lines] = [some(0, width), some(0, height)];
  const edge = Math.round(width / 100);
  if (share([edge, width - 1 - edge], lines) > EDGE) return 'page';
  if (share(columns, lines) <= CARD) return 'nothing';
  const free = Math.round(height * FREE);
  return share(columns, [...some(0, free), ...some(height - free, height)]) > EDGE ? 'squeezed' : 'card';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // a word and no exit code: whoever hears nothing must not take that for a yes
  console.log(whatLiesThere(readPng(readFileSync(process.argv[2]))));
}
