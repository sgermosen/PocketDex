/** How the second layout of every screen measures words (e2e/support/phone-layout/ruler.mjs), here with a made-up text instead of a browser. */
import { describe, expect, it } from 'vitest';
import { MeasureMode } from 'yoga-layout/load';
import { ruler } from '../../e2e/support/phone-layout/ruler.mjs';

const LETTER = 20;
const LINE = 30;
/** Every letter is as wide as every other one, and what has no room is torn apart, as a browser does it. */
const twinOf = (text: string) => {
  const words = text.split(' ').map((word) => word.length);
  const sizeIn = (width: string) => {
    if (width === 'max-content') return { width: text.length * LETTER, height: LINE };
    if (width === 'min-content') return { width: Math.max(...words) * LETTER, height: words.length * LINE };
    const most = Math.floor(Number.parseFloat(width) / LETTER);
    let [lines, used] = [0, most];
    for (const word of words) {
      if (used + 1 + word <= most) used += 1 + word;
      else [lines, used] = [lines + Math.ceil(word / most), word % most || most];
    }
    return { width: Number.parseFloat(width), height: lines * LINE };
  };
  return { sizeIn, longestWord: () => Math.max(...text.split(/[^\p{L}\p{N}]+/u).map((word) => word.length)) * LETTER };
};
const highIn = (width: number, options: { grown?: number; higher?: number }, text = 'Somebody you know') =>
  ruler(twinOf(text), options)(width, MeasureMode.AtMost, Number.NaN, MeasureMode.Undefined).height;

describe('a word that is longer than its line', () => {
  it('has room as long as it is whole', () => expect(highIn(160, { grown: 2 })).toBe(2 * LINE));
  it('is made smaller on a phone when its letters are large: no line more', () => {
    expect(highIn(159, { grown: 2 })).toBe(2 * LINE);
    expect(highIn(81, { grown: 2 })).toBe(2 * LINE);
  });
  it('is torn apart with usual letters, and that is found', () => expect(highIn(159, {})).toBe(3 * LINE));
  it('is torn apart as well where even the usual letters have no room', () =>
    expect(highIn(120, { grown: 1.2 })).toBe(3 * LINE));
  it('may be an address: it goes on behind its signs, and its letters stay as they are', () =>
    expect(highIn(260, { grown: 2 }, 'somebody@example.com')).toBe(2 * LINE));
});

describe('the height of a text', () => {
  it('counts lines in whole pixels where that is asked for', () => expect(highIn(160, { higher: 1.1 })).toBe(66));
  it('is never more than there is, and says how much there was', () => {
    const heard: number[] = [];
    const measure = ruler(twinOf('Somebody you know'), { heard: (height: number) => heard.push(height) });
    expect(measure(160, MeasureMode.Exactly, 40, MeasureMode.AtMost)).toEqual({ width: 160, height: 40 });
    expect(measure(160, MeasureMode.Exactly, 500, MeasureMode.AtMost)).toEqual({ width: 160, height: 2 * LINE });
    expect(measure(500, MeasureMode.AtMost, Number.NaN, MeasureMode.Undefined)).toEqual({ width: 340, height: LINE });
    expect(heard).toEqual([40, 500]);
  });
});
