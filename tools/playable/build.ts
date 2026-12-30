/**
 * `npm run playable`: the game as plain files for any web server, to show it to people without a phone. Output: build/playable.
 * index.html is a page with a phone on it, game.html the game alone. Nobody is asked anything over the network, so everybody plays as a guest, and
 * what they do stays in their browser. Walking and waiting are buttons behind the tab at the left edge.
 *   npm run playable -- <folder>    write it somewhere else
 * Try it: npx http-server build/playable
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** Addresses that begin at the root of a web server become addresses beside the page, so that the files can lie in any folder. */
export const beside = (text: string): string =>
  text.replaceAll(/(["'`])\/(assets|viro|_expo)\//g, '$1./$2/').replaceAll(/`\/(\$\{file\}`)/g, '`./$1');

/** The page around the phone. It speaks the language of the browser. */
export function page(template: string, words: Record<string, Record<string, string>>): string {
  const english = words.en ?? {};
  return template
    .replace('"{{words}}"', () => JSON.stringify(words).replaceAll('<', '\\u003c'))
    .replaceAll(/\{\{(\w+)\}\}/g, (_, key: string) => {
      const text = english[key];
      if (!text) throw new Error(`words.json has no "${key}"`);
      return text;
    })
    .trimStart();
}

function build(folder: string): void {
  rmSync(folder, { recursive: true, force: true });
  const { status } = spawnSync(process.execPath, ['scripts/harness.mjs', 'export', '--output-dir', folder], {
    cwd: at('../../apps/mobile'),
    stdio: 'inherit',
    env: { ...process.env, EXPO_PUBLIC_API_URL: 'https://offline.invalid' },
  });
  if (status !== 0) process.exit(status ?? 1);
  const scripts = join(folder, '_expo/static/js/web');
  const texts = [join(folder, 'index.html'), ...readdirSync(scripts).map((name) => join(scripts, name))];
  for (const file of texts) writeFileSync(file, beside(readFileSync(file, 'utf8')));
  renameSync(join(folder, 'index.html'), join(folder, 'game.html'));
  const words = JSON.parse(readFileSync(at('words.json'), 'utf8'));
  writeFileSync(join(folder, 'index.html'), page(readFileSync(at('page.html'), 'utf8'), words));
  console.log(`Ready: ${folder}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build(resolve(process.argv[2] ?? at('../../build/playable')));
