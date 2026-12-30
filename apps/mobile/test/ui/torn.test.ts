import { describe, expect, it } from 'vitest';
import { joined } from '../../src/ui/text/together.native.ts';
import type { Fit } from '../../src/ui/text/torn.ts';
import { afterLook, isTorn } from '../../src/ui/text/torn.ts';

it('sees half a word at the end of a line', () => {
  expect(isTorn(['Mantaripos', 'a'])).toBe(true);
  expect(isTorn(['¿Empezamo', 's, Despertarde?'])).toBe(true);
});

it('sees a word that has lost its half although it was kept together at its hyphen', () => {
  expect(isTorn(['a grown-', '\u2060up'])).toBe(true);
  expect(isTorn(['a grown-\u2060', 'up'])).toBe(true);
  expect(isTorn(['a grown', '-\u2060up'])).toBe(true);
  expect(isTorn(['Whisper-\u2060wei', 'ght'])).toBe(true);
  expect(isTorn(['a ', 'grown-\u2060up'])).toBe(false);
});

it('sees a sign that has lost its word', () => {
  expect(isTorn(['¿Cómo ', 'caminamos', '?'])).toBe(true);
  expect(isTorn(['Privacy', '. '])).toBe(true);
  expect(isTorn(['¿', 'Caminamos?'])).toBe(true);
  expect(isTorn(['one, ', 'two'])).toBe(false);
  expect(isTorn(['here ', '(there)'])).toBe(false);
});

it('leaves whole words, hyphens and addresses alone', () => {
  expect(isTorn(['A new ', 'account'])).toBe(false);
  expect(isTorn(['To the Cheer-', 'Off'])).toBe(false);
  expect(isTorn(['lantern@', 'family.test'])).toBe(false);
  expect(isTorn(['One line'])).toBe(false);
  expect(isTorn([])).toBe(false);
});

describe('a phone looks at a text until no word is torn', () => {
  /** Lines as a phone makes them: they end behind a space or a hyphen that may break, and a word that is too long is cut where the line is full. */
  function linesOf(text: string, room: number): string[] {
    const lines = [''];
    for (const part of text.split(/(?<= )|(?<=-)(?!\u2060)/)) {
      if (lines.at(-1) && (lines.at(-1) + part).trimEnd().length > room) lines.push('');
      for (const sign of part) {
        if (lines.at(-1)!.length >= room && sign !== ' ') lines.push('');
        lines[lines.length - 1] += sign;
      }
    }
    return lines;
  }
  /** room = letters in a line as they are drawn. */
  function read(text: string, room: number, asked: number): { size: number; lines: string[] } {
    const [kept, grow] = [joined(text), 1.7];
    let fit: Fit = { most: grow, apart: false };
    for (let looks = 0; looks < 40; looks++) {
      const size = Math.min(fit.most, asked);
      const lines = linesOf(fit.apart ? text : kept, Math.floor(room / size));
      const next = afterLook(fit, { grow, asked, hyphens: kept !== text }, lines);
      if (!next) return { size, lines: lines.map((line) => line.replaceAll('\u2060', '').trim()) };
      fit = next;
    }
    throw new Error('it never ends');
  }

  it('and a word with a hyphen goes to the next line as a whole', () => {
    expect(read('For all grown-ups', 14, 1)).toEqual({ size: 1, lines: ['For all', 'grown-ups'] });
    expect(read('For all grown-ups', 21, 1.5)).toEqual({ size: 1.5, lines: ['For all', 'grown-ups'] });
  });

  it('gives back a part of its size when the word is longer than its line', () => {
    const { size, lines } = read('A Whisper-weight', 18, 1.7);
    expect(lines).toEqual(['A', 'Whisper-weight']);
    expect(size).toBeGreaterThan(1);
    expect(size).toBeLessThan(1.3);
  });

  it('breaks it at the hyphen when it is too long at any size, and leaves the letters large', () => {
    expect(read('A Whisper-weight', 9, 1)).toEqual({ size: 1, lines: ['A', 'Whisper-', 'weight'] });
    expect(read('A Whisper-weight', 13.7, 1.7)).toEqual({ size: 1.7, lines: ['A', 'Whisper-', 'weight'] });
  });

  it('and stops when nothing helps', () => {
    expect(read('Mantariposa', 6, 1.7).size).toBe(1);
  });
});
