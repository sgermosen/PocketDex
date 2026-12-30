/** The list of words that we do not write: each entry with a sentence that it refuses and a good one that it lets through. */
import { describe, expect, it } from 'vitest';
import { FORBIDDEN_WORDS, forbiddenWord, translations, WHY_NOT, type Why } from '../src/index.ts';
import { HEARD_IN_NAMES, heardInName, pattern } from '../src/words.ts';
import { EVERY_KIND, NAMES, SENTENCES } from './support/sentences.ts';

const reasons = Object.keys(WHY_NOT) as Why[];
const languages = Object.keys(FORBIDDEN_WORDS);
const forgotten = Object.fromEntries(Object.keys(EVERY_KIND.en!).map((kind) => [kind, '']));

it('there is a list for every language of the game', () => {
  expect(languages).toEqual(['en', ...Object.keys(translations)]);
  expect(Object.keys(SENTENCES)).toEqual(languages);
});

it.each(languages)('the list in %s refuses every kind of sentence that no language may let through', (language) => {
  // a language without a line in EVERY_KIND is named with all of them
  const sentences = Object.entries({ ...forgotten, ...EVERY_KIND[language] });
  const through = sentences.filter(([, sentence]) => !sentence || !forbiddenWord(sentence, language));
  expect(through.map(([kind, sentence]) => `${kind}: ${sentence || 'no sentence yet'}`)).toEqual([]);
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
    expect(() => forbiddenWord('Olá!', 'xx')).toThrow('no list of forbidden words for "xx"');
  });
});

/** Two words become one name, and the rude one hides in the middle, where nobody looks for a whole word. */
describe.each(languages)('a name in %s', (language) => {
  const bad = NAMES[language]!.map(([name]) => ({
    name: name.replace(/[[\]]/g, ''),
    part: /\[(.+)\]/.exec(name)![1]!,
  }));

  it('is refused for a part that everybody hears', () => {
    for (const { name, part } of bad) expect(heardInName(name, language), name).toBe(part);
  });

  it('may look like a rude one', () => {
    expect(NAMES[language]!.map(([, good]) => good).filter((good) => heardInName(good, language))).toEqual([]);
  });

  it('has an example for every part on the list', () => {
    const parts = HEARD_IN_NAMES[language]!;
    expect(parts.filter((part) => !bad.some(({ name }) => new RegExp(part, 'iu').test(name)))).toEqual([]);
  });
});

it('a name is never compared with the list of the wrong language', () => {
  expect(heardInName('Nadapack', 'en')).toBeNull();
  expect(heardInName('Nadapack', 'es')).toBe('pack');
  expect(() => heardInName('Olá', 'xx')).toThrow('no list of forbidden words for "xx"');
});
