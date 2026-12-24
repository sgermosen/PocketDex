/** Compares a translation with the English source. Used by the tests and by `npm run missing`, never by the app. */

import { en } from './en/index.ts';
import { es } from './es/index.ts';
import type { Locale } from './locale.ts';
import { flatten, isPlural } from './translator.ts';
import type { Leaf } from './types.ts';

export const TRANSLATIONS: Record<Exclude<Locale, 'en'>, object> = { es };

export interface Differences {
  /** In English but not here: the app shows English. */
  missing: string[];
  /** Here but not in English: nobody can ever see it. */
  extra: string[];
  /** Other parameters, or a plural on one side only. */
  different: string[];
}

export const paramsOf = (leaf: Leaf): string[] => {
  const all = isPlural(leaf) ? `${leaf.one} ${leaf.other} {count}` : leaf;
  return [...new Set([...all.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort();
};

export function compareTexts(translation: object, source: object = en): Differences {
  const from = flatten(source);
  const to = flatten(translation);
  const same = (key: string): boolean => {
    const a = from.get(key)!;
    const b = to.get(key)!;
    return isPlural(a) === isPlural(b) && paramsOf(a).join() === paramsOf(b).join();
  };
  return {
    missing: [...from.keys()].filter((key) => !to.has(key)),
    extra: [...to.keys()].filter((key) => !from.has(key)),
    different: [...from.keys()].filter((key) => to.has(key) && !same(key)),
  };
}
