/** Finds a text, picks the plural form and fills in the parameters. */

import { en } from './en/index.ts';
import { es } from './es/index.ts';
import type { Formats } from './format.ts';
import { createFormats } from './format.ts';
import type { Locale } from './locale.ts';
import { cleanTag, languageOf } from './locale.ts';
import { nicknameIn } from './nicknames.ts';
import { pluralRule } from './plural.ts';
import type { Leaf, Plural, TextArgs, TextKey } from './types.ts';

export interface Translator extends Formats {
  /** t('common.button.ok'), t('common.count.brumigos', { count: 3 }) */
  <K extends TextKey>(key: K, ...args: TextArgs<K>): string;
  /** Cleaned tag, for example 'es-MX'. */
  readonly locale: string;
  readonly language: Locale;
  /** For keys that are put together at run time from data. */
  has(key: string): key is TextKey;
  /** The name of a player or a family. Never for the name of a Brumigo, which somebody has typed. */
  nickname(name: string): string;
}

export const isPlural = (value: unknown): value is Plural =>
  typeof value === 'object' && value !== null && Object.keys(value).length === 2 && 'one' in value && 'other' in value;

/** { a: { b: 'x' } } -> 'a.b' => 'x' */
export function flatten(tree: object, prefix = '', out = new Map<string, Leaf>()): Map<string, Leaf> {
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string' || isPlural(value)) out.set(prefix + key, value);
    else if (value) flatten(value as object, `${prefix}${key}.`, out);
  }
  return out;
}

const TREES: Record<Locale, object> = { en, es };
const texts = new Map<Locale, Map<string, Leaf>>();
const textsOf = (language: Locale): Map<string, Leaf> => {
  let flat = texts.get(language);
  if (!flat) {
    flat = flatten(TREES[language]);
    texts.set(language, flat);
  }
  return flat;
};

const translators = new Map<string, Translator>();

/** The translator of a language. Cheap to call again: every tag is prepared once. */
export function createTranslator(locale: string): Translator {
  const tag = cleanTag(locale) || 'en';
  const ready = translators.get(tag);
  if (ready) return ready;

  const language = languageOf(tag);
  // an unknown language reads English texts and must not mix them with foreign numbers
  const formats = createFormats(tag.startsWith(language) ? tag : language);
  const form = pluralRule(language);
  const own = textsOf(language);
  const source = textsOf('en');

  const translate = (key: string, params: Record<string, string | number> = {}): string => {
    const leaf = own.get(key) ?? source.get(key);
    // the key itself is ugly but tells a tester exactly what is missing
    if (leaf === undefined) return key;
    const text = typeof leaf === 'string' ? leaf : leaf[form(Number(params.count))];
    return text.replace(/\{(\w+)\}/g, (all, name: string) => {
      const value = Object.hasOwn(params, name) ? params[name] : undefined;
      if (value === undefined) return all;
      return typeof value === 'number' ? formats.number(value) : value;
    });
  };

  const t = Object.assign(translate, formats, {
    locale: tag,
    language,
    has: (key: string): key is TextKey => source.has(key),
    nickname: (name: string): string => nicknameIn(language, name),
  }) as Translator;
  translators.set(tag, t);
  return t;
}
