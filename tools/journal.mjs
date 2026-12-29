/** Reads docs/journal: what the last ones who worked here left for the next ones. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { between } from './measure.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
/** Date and letter, also the signature on a task. */
export const PAGE = /^\d{4}-\d\d-\d\d-[a-z]+$/;

const nextOf = (text) => between(text, '\n## Next\n', '\n## ').replace('\n## Next\n', '').trim();

/** The newest pages first. A page that still says what the template says has no message for anybody yet. */
export function journal(root = ROOT) {
  const folder = join(root, 'docs/journal');
  if (!existsSync(folder)) return [];
  const read = (file) => readFileSync(join(folder, file), 'utf8');
  const empty = existsSync(join(folder, 'TEMPLATE.md')) ? nextOf(read('TEMPLATE.md')) : '';
  return readdirSync(folder)
    .filter((file) => file.endsWith('.md') && PAGE.test(file.slice(0, -3)))
    .sort()
    .reverse()
    .map((file) => {
      const text = read(file);
      const next = nextOf(text);
      return {
        file: `docs/journal/${file}`,
        title: /^# (.*)$/m.exec(text)?.[1] ?? file,
        next: next === empty ? '' : next,
      };
    });
}

/** The newest page that says how to go on. */
export const lastWord = (root = ROOT) => journal(root).find((page) => page.next);
