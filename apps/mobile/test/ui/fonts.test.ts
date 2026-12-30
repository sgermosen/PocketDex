import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { LetterFile } from '../../../../tools/fonts.ts';
import { FOLDER, LETTERS, original, sumOf, tablesOf, withLowLines } from '../../../../tools/fonts.ts';

// the files themselves are for a phone
vi.mock('../../src/ui/theme/fonts.ts', () => ({ FONTS: {} }));
const { TYPE } = await import('../../src/ui/theme/type.ts');

const names = Object.keys(LETTERS) as LetterFile[];
const copy = (name: string) => readFileSync(join(FOLDER, `${name}.ttf`));

/** What a font asks for above and below the line on which its letters stand, as a share of its size. */
function asked(font: Buffer) {
  const { head, hhea } = tablesOf(font);
  const size = font.readUInt16BE(head.at + 18);
  return { above: font.readInt16BE(hhea.at + 4) / size, below: -font.readInt16BE(hhea.at + 6) / size };
}

/** How far a letter reaches up, as a share of the size. */
function topOf(font: Buffer, letter: string): number {
  const { head, cmap, loca, glyf } = tablesOf(font);
  const code = letter.codePointAt(0)!;
  let glyph = 0;
  for (let i = 0; i < font.readUInt16BE(cmap.at + 2); i++) {
    const at = cmap.at + font.readUInt32BE(cmap.at + 8 + 8 * i);
    if (font.readUInt16BE(at) !== 4) continue;
    const all = font.readUInt16BE(at + 6);
    let part = 0;
    while (font.readUInt16BE(at + 14 + part) < code) part += 2;
    const first = font.readUInt16BE(at + 16 + all + part);
    const shift = font.readInt16BE(at + 16 + 2 * all + part);
    const from = at + 16 + 3 * all + part;
    const far = font.readUInt16BE(from);
    if (first > code) continue;
    glyph = ((far ? font.readUInt16BE(from + far + 2 * (code - first)) : code) + shift) & 0xffff;
  }
  expect(glyph, `${letter} is in the font`).toBeGreaterThan(0);
  const long = font.readUInt16BE(head.at + 50) === 1;
  const place = long ? font.readUInt32BE(loca.at + 4 * glyph) : 2 * font.readUInt16BE(loca.at + 2 * glyph);
  return font.readInt16BE(glyf.at + place + 8) / font.readUInt16BE(head.at + 18);
}

describe('the letters of the iPhone', () => {
  it.each(names)('%s is the one of the package with lower lines', (name) => {
    // if not: a new version of the package is here, so run "npx tsx tools/fonts.ts" and commit apps/mobile/assets/fonts
    expect(copy(name).equals(withLowLines(original(name)))).toBe(true);
  });

  it.each(names)('%s keeps its letters where they were, and stays a sound file', (name) => {
    const [old, own] = [original(name), copy(name)];
    const [before, now] = [asked(old), asked(own)];
    expect(now.above + now.below).toBeLessThanOrEqual(1);
    expect(now.above - now.below).toBeCloseTo(before.above - before.below, 5);
    expect(sumOf(own)).toBe(0xb1b0afba);
    const changed = [...old.keys()].filter((i) => old[i] !== own[i]);
    // six numbers of two bytes in two tables, their two sums, and the sum of all
    expect(changed.length).toBeLessThanOrEqual(24);
  });

  it.each(Object.entries(TYPE))('puts a line of "%s" into the middle, and no accent is cut off', (_, line) => {
    const font = copy(line.fontFamily);
    const { above, below } = asked(font);
    expect((above + below) * line.fontSize).toBeLessThanOrEqual(line.lineHeight);
    const feet = line.lineHeight / 2 + ((above - below) / 2) * line.fontSize;
    for (const letter of 'ÁÉÍÓÚÑÜ') expect(feet, letter).toBeGreaterThanOrEqual(topOf(font, letter) * line.fontSize);
  });
});
