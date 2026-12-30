/**
 * The safety sentences are promises to parents, to the stores and to a lawyer. docs/legal/SAFETY_CONCEPT.md, section 6, and
 * docs/legal/STORE_FORMS.md, section 6, show them, and the game says them: nobody changes one of the two alone.
 */
import { readFileSync } from 'node:fs';
import { createTranslator, LANGUAGES } from '@game/i18n';
import { describe, expect, it } from 'vitest';

/** The name of a language at the head of a table. A new language brings its own column. */
const COLUMN: Record<string, string> = { en: 'English', es: 'Spanish' };

/** The table of one section, a line for each row: what stands at the head of the column, and what stands below it. */
function tableOf(file: string, section: number): Array<Record<string, string>> {
  const text = readFileSync(new URL(`../../docs/legal/${file}`, import.meta.url), 'utf8');
  const part = text.split(/^## /m).find((one) => one.startsWith(`${section}. `)) ?? '';
  const rows = part.split('\n').filter((line) => line.startsWith('|'));
  const [head = [], , ...body] = rows.map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim()),
  );
  return body.map((cells) => Object.fromEntries(head.map((name, at) => [name, cells[at] ?? ''])));
}

describe.each(LANGUAGES.map(({ id }) => id))('what we say so that nobody gets hurt, in %s', (language) => {
  const t = createTranslator(language);
  /** None of these sentences has a gap for a name or a number. */
  const say = (key: string): string => t(key as 'home.tip');
  const column = COLUMN[language]!;

  it.each(tableOf('SAFETY_CONCEPT.md', 6))('$When', (row) => {
    const said = [...(row['In the game'] ?? '').matchAll(/`([^`]+)`/g)].map(([, key]) => say(key!));
    // three pictures say one sentence together, or the same sentence is said in two places
    const whole = said.length > 0 && said.every((one) => one === said[0]) ? said[0] : said.join(' ');
    expect(whole).toBe(row[column]);
  });

  it('before the camera opens', () => {
    const [everyTime] = tableOf('STORE_FORMS.md', 6);
    expect(everyTime?.[column]).toBe(`**"${say('ar.safety.words')}"**`);
  });
});

it('leaves no sentence out', () => {
  expect(tableOf('SAFETY_CONCEPT.md', 6)).toHaveLength(13);
});
