/**
 * Texts of the app. English is the source, every other language has the same tree.
 *
 *   const t = createTranslator(profile.locale);
 *   t('common.button.ok')                         'OK'
 *   t('common.count.brumigos', { count: 3 })      '3 Brumigos'
 *   t(`common.element.${species.element}`)        dynamic keys stay typed
 *   t.distance(1250)  t.minutes(25)  t.price(499, 'EUR')  t.date('2026-12-24')
 *
 * A new text: add it to src/en/<area>.ts and src/es/<area>.ts. A new area also needs a line in both index files.
 * Words we use and words we never write: docs/STORY_BIBLE.md, section 3.
 */
export type { DateStyle, Formats } from './format.ts';
export { createFormats } from './format.ts';
export type { Locale } from './locale.ts';
export { cleanTag, LANGUAGES, languageOf, pickLocale } from './locale.ts';
export type { Translator } from './translator.ts';
export { createTranslator } from './translator.ts';
export type { Plural, TextArgs, TextKey, TextParams, Texts, Translation } from './types.ts';
