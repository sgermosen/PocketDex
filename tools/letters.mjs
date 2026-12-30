/**
 * Cuts the wooden letters for the posters of the festivals: the outlines of the capitals of our own display font, as path data that can be
 * bent and stretched. Run it again when the font changes or a language needs another letter.
 *
 *   node tools/letters.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FONT = '../node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf';
const TARGET = '../apps/mobile/src/features/festival/type/letters.ts';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÁÀÂÃÄÇÉÈÊÍÓÔÕÖÚÜÑ0123456789-–.,:!?¡¿’&';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const font = readFileSync(path(FONT));

const tables = Object.fromEntries(
  Array.from({ length: font.readUInt16BE(4) }, (_, i) => {
    const at = 12 + i * 16;
    return [font.toString('latin1', at, at + 4), font.readUInt32BE(at + 8)];
  }),
);
const wideOffsets = font.readInt16BE(tables.head + 50) === 1;
const outlineAt = (glyph) =>
  tables.glyf +
  (wideOffsets ? font.readUInt32BE(tables.loca + glyph * 4) : font.readUInt16BE(tables.loca + glyph * 2) * 2);
const advances = font.readUInt16BE(tables.hhea + 34);
const advanceOf = (glyph) => font.readUInt16BE(tables.hmtx + Math.min(glyph, advances - 1) * 4);

/** The table of letters in format 4, which every font has. */
const letterMap = Array.from(
  { length: font.readUInt16BE(tables.cmap + 2) },
  (_, i) => tables.cmap + font.readUInt32BE(tables.cmap + 8 + i * 8),
).find((at) => font.readUInt16BE(at) === 4);

function glyphOf(letter) {
  const code = letter.codePointAt(0);
  const bytes = font.readUInt16BE(letterMap + 6);
  for (let i = 0; i < bytes; i += 2) {
    if (code > font.readUInt16BE(letterMap + 14 + i)) continue;
    const start = font.readUInt16BE(letterMap + 16 + bytes + i);
    if (code < start) break;
    const delta = font.readInt16BE(letterMap + 16 + bytes * 2 + i);
    const at = letterMap + 16 + bytes * 3 + i;
    const range = font.readUInt16BE(at);
    if (!range) return (code + delta) & 0xffff;
    const glyph = font.readUInt16BE(at + range + (code - start) * 2);
    if (glyph) return (glyph + delta) & 0xffff;
    break;
  }
  throw new Error(`The font has no letter "${letter}"`);
}

/** Closed lines of points [x, y, lies on the line]. A letter with an accent is made of two others. */
function linesOf(glyph) {
  let at = outlineAt(glyph);
  const count = font.readInt16BE(at);
  at += 10;
  if (count < 0) return partsOf(at);
  const ends = Array.from({ length: count }, (_, i) => font.readUInt16BE(at + i * 2));
  at += count * 2;
  at += 2 + font.readUInt16BE(at);
  const flags = [];
  while (flags.length <= ends.at(-1)) {
    const flag = font[at++];
    flags.push(flag);
    if (flag & 8) for (let again = font[at++]; again > 0; again--) flags.push(flag);
  }
  const axis = (short, same) => {
    let value = 0;
    return flags.map((flag) => {
      if (flag & short) value += flag & same ? font[at++] : -font[at++];
      else if (!(flag & same)) {
        value += font.readInt16BE(at);
        at += 2;
      }
      return value;
    });
  };
  const xs = axis(2, 16);
  const ys = axis(4, 32);
  return ends.map((end, i) => {
    const start = i ? ends[i - 1] + 1 : 0;
    return Array.from({ length: end - start + 1 }, (_, k) => [
      xs[start + k],
      ys[start + k],
      (flags[start + k] & 1) === 1,
    ]);
  });
}

function partsOf(start) {
  const lines = [];
  for (let at = start, more = true; more; ) {
    const flags = font.readUInt16BE(at);
    const part = font.readUInt16BE(at + 2);
    if (flags & 0xc8) throw new Error('A letter with turned or scaled parts');
    const words = (flags & 1) === 1;
    const [dx, dy] = words
      ? [font.readInt16BE(at + 4), font.readInt16BE(at + 6)]
      : [font.readInt8(at + 4), font.readInt8(at + 5)];
    lines.push(...linesOf(part).map((points) => points.map(([x, y, on]) => [x + dx, y + dy, on])));
    at += words ? 8 : 6;
    more = (flags & 0x20) !== 0;
  }
  return lines;
}

/** The line on which the letters stand is 0, and up is negative. */
function pathOf(points) {
  // two points beside the line have one on it between them
  const all = points.flatMap((point, i) => {
    const next = points[(i + 1) % points.length];
    return point[2] || next[2] ? [point] : [point, [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2, true]];
  });
  while (!all[0][2]) all.push(all.shift());
  const pair = ([x, y]) => `${Math.round(x)} ${Math.round(-y) || 0}`;
  let d = `M${pair(all[0])}`;
  for (let i = 1; i < all.length; i++)
    if (all[i][2]) d += `L${pair(all[i])}`;
    else {
      d += `Q${pair(all[i])} ${pair(all[(i + 1) % all.length])}`;
      i++;
    }
  return `${d}Z`;
}

const rows = [...LETTERS].map((letter) => {
  const glyph = glyphOf(letter);
  return `  '${letter}': [${advanceOf(glyph)}, '${linesOf(glyph).map(pathOf).join('')}'],`;
});
writeFileSync(
  path(TARGET),
  `/**
 * Wooden letters: width and outline of every capital of Baloo 2 ExtraBold (SIL Open Font License), 1000 units for one em, the line on which
 * they stand is 0. Written by \`node tools/letters.mjs\`, not by hand.
 */
// biome-ignore format: one letter, one line
export const LETTERS: Readonly<Record<string, readonly [advance: number, outline: string]>> = {
${rows.join('\n')}
};
`,
);
console.log(`${rows.length} letters`);
