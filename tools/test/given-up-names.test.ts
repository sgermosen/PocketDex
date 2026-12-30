/** Names that we gave up stay away: a toy has them, or people hear something else in them. The list and the reasons are in task T-001. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rawContentIn } from '@game/content';
import { describe, expect, it } from 'vitest';

const path = (file: string): string => fileURLToPath(new URL(`../../${file}`, import.meta.url));
const read = (file: string): string => readFileSync(path(file), 'utf8');

const LOOKS = 'packages/content/looks/creatures/';
/** Where a name is written down, apart from the game itself. The screens take every name from there. */
const PAGES: Record<string, string[]> = {
  en: [
    'docs/store/LISTING_EN.md',
    'docs/MARKETING.md',
    'docs/STORY_BIBLE.md',
    ...readdirSync(path(LOOKS)).map((file) => LOOKS + file),
  ],
  es: ['docs/store/LISTING_ES.md'],
};
const texts = Object.fromEntries(
  Object.entries(PAGES).map(([language, pages]) => [
    language,
    [JSON.stringify(rawContentIn(language)), ...pages.map(read)].join('\n'),
  ]),
);
const namesIn = (language: string): string[] => {
  const { species, realms, events } = rawContentIn(language);
  return [...species, ...realms, ...events].map((one) => one.name);
};

const rows = [
  ...read('tasks/T-001-search-and-register-the-names.md').matchAll(
    /^ *\| (en|es) \| ([^|]+?)( \(the sound stays\))? \| ([^|]+) \|/gm,
  ),
].map(([, language, old, sound, now]) => ({
  language: language!,
  old: old!,
  now: now!,
  // a clock may still say "tock", but in the middle of a sentence it would be the name
  written: new RegExp(sound ? `[\\p{L},] ${old}\\b` : old!, 'u'),
}));

it('the table is there', () => {
  expect(rows.length).toBeGreaterThan(10);
});

describe.each(rows)('$old ($language)', ({ language, old, now, written }) => {
  it(`is ${now} now, everywhere`, () => {
    expect(namesIn(language)).toContain(now);
    expect(namesIn(language)).not.toContain(old);
    expect(texts[language]).not.toMatch(written);
  });
});
