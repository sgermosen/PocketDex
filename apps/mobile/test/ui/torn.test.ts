import { expect, it } from 'vitest';
import { isTorn } from '../../src/ui/text/torn.ts';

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

it('leaves whole words, hyphens and addresses alone', () => {
  expect(isTorn(['A new ', 'account'])).toBe(false);
  expect(isTorn(['To the Cheer-', 'Off'])).toBe(false);
  expect(isTorn(['lantern@', 'family.test'])).toBe(false);
  expect(isTorn(['One line'])).toBe(false);
  expect(isTorn([])).toBe(false);
});
