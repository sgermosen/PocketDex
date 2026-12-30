/** The list of words that we do not write: each entry with a sentence that it refuses and a good one that it lets through. */
import { describe, expect, it } from 'vitest';
import { FORBIDDEN_WORDS, forbiddenWord, translations, WHY_NOT, type Why } from '../src/index.ts';
import { pattern } from '../src/words.ts';
import { SENTENCES } from './support/sentences.ts';

const reasons = Object.keys(WHY_NOT) as Why[];
const languages = Object.keys(FORBIDDEN_WORDS);

it('there is a list for every language of the game', () => {
  expect(languages).toEqual(['en', ...Object.keys(translations)]);
  expect(Object.keys(SENTENCES)).toEqual(languages);
});

describe.each(languages.flatMap((language) => reasons.map((why) => [language, why] as const)))(
  '%s, %s',
  (language, why) => {
    const sentences = SENTENCES[language]![why];

    it('refuses the bad sentences and says which part of them is wrong', () => {
      for (const [bad] of sentences) {
        const [, word] = /\[(.+)\]/.exec(bad)!;
        expect(forbiddenWord(bad.replace(/[[\]]/g, ''), language, [why]), bad).toEqual({ word, why });
      }
    });

    it('lets the good sentences through, whatever the reason', () => {
      expect(sentences.map(([, good]) => good).filter((good) => forbiddenWord(good, language, reasons))).toEqual([]);
    });

    it('has an example for every entry', () => {
      const bad = sentences.map(([sentence]) => sentence.replace(/[[\]]/g, ''));
      expect(
        FORBIDDEN_WORDS[language]![why].filter((entry) => !bad.some((text) => pattern([entry]).test(text))),
      ).toEqual([]);
    });
  },
);

describe('a forbidden word', () => {
  it('is the first one of the text, whatever its reason', () => {
    expect(forbiddenWord('Hurry up and catch it!', 'en')).toEqual({ word: 'Hurry up', why: 'pressure' });
    expect(forbiddenWord('Catch it, hurry up!', 'en')).toEqual({ word: 'Catch', why: 'otherGames' });
  });

  it('can be looked for with some of the reasons only', () => {
    expect(forbiddenWord('We answer for damage.', 'en')?.why).toBe('otherGames');
    expect(forbiddenWord('We answer for damage.', 'en', ['pressure', 'guilt'])).toBeNull();
  });

  it('is no secret in general, only where somebody speaks with a child', () => {
    expect(forbiddenWord('The secret sauce of Nana.', 'en')).toBeNull();
    expect(forbiddenWord('La salsa secreta de Nana.', 'es')).toBeNull();
    expect(forbiddenWord('The secret sauce of Nana.', 'en', ['secrets'])).toEqual({ word: 'secret', why: 'secrets' });
  });

  it('does not hide behind another apostrophe, a line break or capital letters', () => {
    for (const text of ["Don't miss it", 'Don’t miss it', 'Dont miss it', "DON'T\n  MISS it"])
      expect(forbiddenWord(text, 'en')?.why, text).toBe('pressure');
    expect(forbiddenWord('Your friends miss\nyou', 'en')).toEqual({ word: 'miss you', why: 'guilt' });
    expect(forbiddenWord('ÚLTIMA OPORTUNIDAD', 'es')?.why).toBe('pressure');
    // some keyboards and programs write an accent as a sign of its own
    expect(forbiddenWord('Tu última oportunidad'.normalize('NFD'), 'es')?.why).toBe('pressure');
  });

  it('is looked for just as fast in a strange text, because the server reads what the console sends', () => {
    // a list that looks for "any number of spaces" needs a minute for the first one, and any test may take five seconds
    expect(forbiddenWord(`Good${' '.repeat(1_000)}morning`, 'en')).toBeNull();
    expect(forbiddenWord('1'.repeat(100_000), 'es')).toBeNull();
  });

  it('is a whole word, also next to letters with accents', () => {
    expect(forbiddenWord('Un baño y una cabaña.', 'es')).toBeNull();
    expect(forbiddenWord('¿Dañó algo?', 'es')?.word).toBe('Dañó');
    // \b would see the end of a word before the é and the ñ
    expect(pattern(['caf']).test('un café')).toBe(false);
    expect(pattern(['a']).test('ña ñañ')).toBe(false);
  });

  it('is never looked for in the wrong language: one without a list fails', () => {
    expect(() => forbiddenWord('Olá!', 'pt')).toThrow('no list of forbidden words for "pt"');
  });
});
