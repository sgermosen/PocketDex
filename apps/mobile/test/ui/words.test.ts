import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { lettersIn, revealed } from '../../src/ui/game/reveal.ts';
import { clearToasts, dropToast, stayFor, toast, useToasts } from '../../src/ui/shell/toasts.ts';
import { isTooLong, titleLook } from '../../src/ui/surfaces/title-look.ts';
import { shortNumber } from '../../src/ui/text/short-number.ts';

describe('numbers in the HUD', () => {
  it('never get longer than six characters', () => {
    expect([0, 950, 9_999, 10_000, 12_345, 999_999, 1_000_000, 12_345_678].map((n) => shortNumber(n))).toEqual([
      '0',
      '950',
      '9999',
      '10k',
      '12.3k',
      '999.9k',
      '1M',
      '12.3M',
    ]);
    for (let n = 1; n < 1e9; n = n * 3 + 1) expect(shortNumber(n).length, String(n)).toBeLessThanOrEqual(6);
  });
  it('never promise more than there is', () => {
    expect(shortNumber(19_999)).toBe('19.9k');
  });
});

const source = resolve(import.meta.dirname, '../../src');

describe('words in a box that is taller than they are', () => {
  it('stand at its top on every phone, as they do in the browser', () => {
    // only Android knows this style: neither a picture of the browser nor an iPhone would show what it moves
    const moved = globSync('**/*.{ts,tsx}', { cwd: source }).filter((file) =>
      readFileSync(join(source, file), 'utf8').includes('textAlignVertical:'),
    );
    expect(moved).toEqual([]);
  });
});

describe('large letters', () => {
  it('are ours on Android as long as React Native forgets there that the height of a line has the same limit as its letters', () => {
    const android = join(
      dirname(createRequire(import.meta.url).resolve('react-native/package.json')),
      'ReactAndroid/src/main/java/com/facebook/react/views/text/TextAttributeProps.kt',
    );
    const [, line] = readFileSync(android, 'utf8').match(
      /var lineHeight: Float[\s\S]*?if \(allowFontScaling\) (toPixelFromSP\(.*?\)) else/,
    )!;
    // is this one red after an update? Then the phone can do it, and ui/text/letters.android.ts may go
    expect(line).toBe('toPixelFromSP(value)');
  });
  it('are never enlarged twice: who asks how large they shall be tells the phone to leave them alone', () => {
    const asks = globSync('**/*.tsx', { cwd: source })
      .map((file) => readFileSync(join(source, file), 'utf8'))
      .filter((text) => /\buseLetters\(\w/.test(text));
    expect(asks).toHaveLength(2);
    for (const text of asks) expect(text).toContain('allowFontScaling={!ours}');
  });
});

describe('text that is being told', () => {
  it('stops after whole words and ends completely', () => {
    const text = 'Look, it shines!';
    expect(text.slice(0, revealed(text, 0))).toBe('Look,');
    expect(text.slice(0, revealed(text, 6))).toBe('Look, it');
    expect(revealed(text, 11)).toBe(text.length);
    expect(revealed(text, 999)).toBe(text.length);
    expect(revealed('', 0)).toBe(0);
  });
  it('comes as fast on a slow phone as on a fast one, a few words at a time at the most', () => {
    const inOneSecond = (pictureMs: number): number => (1000 / pictureMs) * lettersIn(pictureMs);
    expect(inOneSecond(45)).toBeCloseTo(44);
    expect(inOneSecond(100)).toBeCloseTo(44);
    expect(inOneSecond(250)).toBeCloseTo(44);
    // the phone was in a pocket, or it draws one picture in five seconds
    expect(lettersIn(5_000)).toBe(18);
    expect(lettersIn(600_000)).toBe(18);
    expect(lettersIn(0)).toBe(1);
  });
});

describe('small notes', () => {
  beforeEach(clearToasts);
  const texts = (): string[] => useToasts.getState().waiting.map(({ text }) => text);

  it('come one after the other', () => {
    toast({ text: 'one' });
    toast({ text: 'two' });
    expect(texts()).toEqual(['one', 'two']);
    dropToast(useToasts.getState().waiting[0]!.id);
    expect(texts()).toEqual(['two']);
  });
  it('replace each other when they are about the same thing', () => {
    toast({ text: 'Level 2', key: 'level' });
    toast({ text: 'other' });
    const { id } = useToasts.getState().waiting[0]!;
    toast({ text: 'Level 3', key: 'level' });
    expect(texts()).toEqual(['Level 3', 'other']);
    expect(useToasts.getState().waiting[0]!.id).toBe(id);
  });
  it('do not pile up', () => {
    for (let i = 0; i < 12; i++) toast({ text: `note ${i}` });
    expect(texts()).toHaveLength(5);
  });
  it('stay long enough for somebody who reads slowly, also when others are waiting', () => {
    const text = 'The sun is getting low. Time for the way home.';
    // ten words, about two in a second
    expect(stayFor(text, 1)).toBeGreaterThan(5_000);
    expect(stayFor(text, 3)).toBeGreaterThan(4_000);
    expect(stayFor(text, 3), 'only the pause before it gets shorter').toBeLessThan(stayFor(text, 1));
    expect(stayFor('x'.repeat(500), 1), 'and nothing stays for ever').toBeLessThanOrEqual(12_000);
  });
});

describe('names of places', () => {
  it('one word is big and shrinks if it must, it never breaks in the middle', () => {
    for (const name of ['Garden', 'Drippopotamus', 'Telodijenchufe'])
      expect(titleLook(name)).toMatchObject({ kind: 'title', lines: 1 });
  });
  it('a sentence gets more lines, and a very long one the room of the picture', () => {
    expect(titleLook('Moonpage Library')).toEqual({ kind: 'heading', lines: 3, icon: true });
    expect(titleLook('La hora del cuento en diez segundos')).toEqual({ kind: 'heading', lines: 3, icon: false });
  });
  it('two short words stay big', () => {
    expect(titleLook('Puddle Harbor').kind).toBe('title');
  });
  it('large letters on a small phone take the room of the picture, before they touch the edge of the ribbon', () => {
    const together = 'Alguien que\u00a0conoces';
    expect([1, 1.3].map((larger) => isTooLong(together, 320, larger))).toEqual([false, true]);
    expect([1.3, 1.4].map((larger) => isTooLong(together, 360, larger))).toEqual([false, true]);
    expect(isTooLong(together, 390, 1.4)).toBe(false);
    expect(isTooLong('Somebody you\u00a0know', 320, 1.3), 'only what stays in one line counts').toBe(false);
  });
});
