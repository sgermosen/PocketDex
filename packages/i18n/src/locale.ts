/** Languages of the app and how a device tag such as 'es-MX' finds the right one. */

export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
] as const;
export type Locale = (typeof LANGUAGES)[number]['id'];

const known = (id: string): id is Locale => LANGUAGES.some((l) => l.id === id);

/** 'es_mx' and 'es-Latn-MX' -> 'es-MX', 'es-419' -> 'es'. This is the form that a player profile stores. */
export function cleanTag(tag: string): string {
  const [language = '', ...rest] = tag.split(/[-_]/);
  const region = rest.find((part) => /^[a-z]{2}$/i.test(part));
  return region ? `${language.toLowerCase()}-${region.toUpperCase()}` : language.toLowerCase();
}

/** Locale of the texts for a tag. English when we do not speak it yet. */
export function languageOf(tag: string): Locale {
  const id = cleanTag(tag).slice(0, 2);
  return known(id) ? id : 'en';
}

/** First tag of the device's list that we speak, for example ['ca-ES', 'es-ES'] -> 'es-ES'. */
export const pickLocale = (preferred: readonly string[]): string =>
  preferred.map(cleanTag).find((tag) => known(tag.slice(0, 2))) ?? 'en';
