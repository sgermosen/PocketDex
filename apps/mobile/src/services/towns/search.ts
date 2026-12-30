/**
 * The list of towns that is inside the app, and the search in it. A grown-up picks a town to place the globe, and nobody
 * has to be asked where that is. What somebody types here is a hint about a home: it is not kept, not logged and not sent.
 *
 * `tools/towns.mjs` writes the file: a line about its source, a line for every country, an empty line, and then the
 * places, the largest first.
 */
import type { LatLng } from '@game/core';
import { cleanTag, LANGUAGES, languageOf } from '@game/i18n';

export interface Town {
  /** The spelling that was typed: *Nueva York* for "nueva", *New York City* for "new". */
  name: string;
  /** In the language of the reader. */
  country: string;
  /** A larger town close by, when the country has this name more than once. */
  near?: string;
  center: LatLng;
}

export interface TownList {
  search(typed: string, locale: string, max?: number): Town[];
}

/** Letters that Unicode does not take apart into a plain letter and a mark. */
const LETTERS: Record<string, string> = {
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  ħ: 'h',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ı: 'i',
  ə: 'e',
  þ: 'th',
};

/** Words that people write shorter than they say them. The names in the file have them in full. */
const SHORT = new Map([
  ['cd', 'ciudad'],
  ['ft', 'fort'],
  ['gral', 'general'],
  ['mt', 'mount'],
  ['pto', 'puerto'],
  ['sta', 'santa'],
  ['sto', 'santo'],
]);

/** *Łódź* becomes *lodz*. Line breaks stay: on a phone a whole list at once takes a third of the time of name by name. */
export const fold = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łøđðħßæœıəþ]/g, (letter) => LETTERS[letter] as string)
    .replace(/[^\p{L}\p{N}\n]+/gu, ' ')
    .replace(/^ | $/gm, '');

/** *Cd. Juárez, México* becomes *ciudad juarez*: behind a comma or in a second line stands the country, if anything. */
const wordsOf = (typed: string): string =>
  fold(typed.replace(/[,\n].*/s, '')).replace(/\b\w+(?= )/g, (word) => SHORT.get(word) ?? word);

export function readTowns(text: string): TownList {
  const [head = '', body = ''] = text.trimEnd().split('\n\n');
  const countries = new Map(head.split('\n').map((line) => [line.slice(0, 2), line.split('|').slice(1)]));
  const rows = body.split('\n');

  // One long text with a line for every spelling. To look through it once is much faster than through 60,000 names.
  const names: string[] = [];
  const places: string[] = [];
  rows.forEach((row, index) => {
    const [name = '', country = '', , , , others] = row.split('|');
    for (const spelling of others ? [name, ...others.split(';')] : [name]) {
      names.push(spelling);
      places.push(`\t${country}${index}`);
    }
  });
  const folded = fold(names.join('\n')).split('\n');
  const long = `\n${folded.map((name, index) => name + places[index]).join('\n')}\n`;

  function town(index: number, words: string, language: number): Town {
    const [name = '', country = '', lat, lng, near, others = ''] = (rows[index] as string).split('|');
    // Without spaces, so that "kings lynn" shows *King's Lynn*.
    const close = (spelling: string) => fold(spelling).replaceAll(' ', '').includes(words.replaceAll(' ', ''));
    return {
      name: [name, ...others.split(';')].find(close) ?? name,
      country: countries.get(country)?.[language] ?? country,
      ...(near && { near }),
      center: { lat: Number(lat), lng: Number(lng) },
    };
  }

  return {
    search(typed, locale, max = 8) {
      const words = wordsOf(typed);
      if (words.length < 2) return [];
      const home = cleanTag(locale).slice(3);
      const language = LANGUAGES.findIndex(({ id }) => id === languageOf(locale));
      const found = new Set<number>();
      // The whole name in the country of the reader, the whole name anywhere, the start of a name, a later word in it.
      for (const wanted of [`\n${words}\t${home}`, `\n${words}\t`, `\n${words}`, ` ${words}`])
        for (let at = long.indexOf(wanted); at >= 0 && found.size < max; at = long.indexOf(wanted, at + 1)) {
          const tab = long.indexOf('\t', at);
          found.add(Number(long.slice(tab + 3, long.indexOf('\n', tab))));
        }
      return [...found].map((index) => town(index, words, language));
    },
  };
}
