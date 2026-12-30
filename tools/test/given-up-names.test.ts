/** Names that we gave up stay away: a toy has them, or people hear something else in them. The list and the reasons are in task T-001. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rawContentIn } from '@game/content';
import { describe, expect, it } from 'vitest';

const read = (file: string): string => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

/** What people of one language can read about our creatures and globes, apart from the screens, which take every name from the game. */
const texts = (language: string): string => {
  const pages = [`docs/store/LISTING_${language.toUpperCase()}.md`];
  if (language === 'en') pages.push('docs/MARKETING.md', 'docs/STORY_BIBLE.md');
  return [JSON.stringify(rawContentIn(language)), ...pages.map(read)].join('\n');
};
const namesIn = (language: string): string[] => {
  const { species, realms, events } = rawContentIn(language);
  return [...species, ...realms, ...events].map((one) => one.name);
};

const rows = [
  ...read('tasks/T-001-search-and-register-the-names.md').matchAll(/^ *\| (en|es) \| ([^|]+) \| ([^|]+) \|/gm),
].map(([, language, old, now]) => ({ language: language!, old: old!, now: now! }));

it('the table is there', () => {
  expect(rows.length).toBeGreaterThan(10);
});

describe.each(rows)('$old ($language)', ({ language, old, now }) => {
  it(`is ${now} now, everywhere`, () => {
    expect(namesIn(language)).toContain(now);
    expect(texts(language)).not.toContain(old);
  });
});
