/**
 * An Android phone can lose the report of a size (docs/guides/ADD_A_SCREEN.md, section 15). Whoever listens has to ask as well: with `useSize`,
 * or with a <Scroller> instead of a ScrollView. e2e/sizes.spec.ts looks at the screens, and this here also reads what no test opens.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';

const src = join(import.meta.dirname, '../../src');
const files = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((one) => one.isFile() && /\.tsx$/.test(one.name))
  .map((one) => join(one.parentPath, one.name));

/** Every opening tag that says one of these words, with the name of its component. */
function tagsWith(text: string, words: RegExp): string[] {
  const found: string[] = [];
  for (const { index } of text.matchAll(words)) {
    const before = text.slice(0, index);
    const start = Math.max(...[...before.matchAll(/<([A-Z][\w.]*)[\s\n]/g)].map((one) => one.index), 0);
    found.push(/^<([\w.]+)/.exec(text.slice(start))?.[1] ?? '?');
  }
  return found;
}

it('nobody waits for a size without asking for it', () => {
  const wrong: string[] = [];
  for (const file of files) {
    const name = relative(src, file).replaceAll('\\', '/');
    if (name === 'ui/surfaces/Scroller.tsx') continue;
    const text = readFileSync(file, 'utf8');
    const asks = /\buse(Size|AskForSizes)\(/.test(text);
    for (const tag of tagsWith(text, /\sonLayout=\{/g))
      if (tag !== 'Scroller' && !asks) wrong.push(`${name}: <${tag} onLayout>. Take useSize`);
    for (const tag of tagsWith(text, /\sonContentSizeChange=\{|\{\.\.\.(scrolls|both\(scrolls|all)\b/g))
      if (!['Scroller', 'LongList', 'FlatList'].includes(tag)) wrong.push(`${name}: <${tag}>. Take a <Scroller>`);
  }
  expect(files.length).toBeGreaterThan(200);
  expect(wrong).toEqual([]);
});

it('a list of hundreds and a shelf ask through their window', () => {
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const [list] of text.matchAll(/<FlatList\b[\s\S]*?\/>/g))
      expect(list, relative(src, file)).toContain('renderScrollComponent={scroller}');
  }
});
