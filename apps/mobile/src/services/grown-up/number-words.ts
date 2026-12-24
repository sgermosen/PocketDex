/**
 * Numbers as words, for the question that only a grown-up can answer. Language data like the plural rules: a new
 * language needs its list here, and a test tells so. Without a list the question shows digits.
 */
import type { Locale } from '@game/i18n';

interface Words {
  /** 0 up to the first regular number. */
  low: string[];
  tens: string[];
  join: string;
}

const split = (text: string): string[] => text.split(' ');

const WORDS: Record<Locale, Words> = {
  en: {
    low: split(
      'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen',
    ),
    tens: split('- - twenty thirty forty fifty sixty seventy eighty ninety'),
    join: '-',
  },
  es: {
    low: split(
      'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve ' +
        'veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve',
    ),
    tens: split('- - veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa'),
    join: ' y ',
  },
};

/** 0-99. */
export function numberWord(n: number, language: Locale): string {
  const words = WORDS[language] as Words | undefined;
  if (!words || !Number.isInteger(n) || n < 0 || n > 99) return String(n);
  const direct = words.low[n];
  if (direct) return direct;
  const ones = n % 10;
  const tens = words.tens[(n - ones) / 10]!;
  return ones ? tens + words.join + words.low[ones]! : tens;
}
