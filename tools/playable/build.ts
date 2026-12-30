/**
 * `npm run playable`: the game as plain files for any web server, to show it to people without a phone. Output: build/playable.
 * index.html is a page with a phone on it, game.html the game alone. Nobody is asked anything over the network, so everybody plays as a guest, and
 * what they do stays in their browser. Walking and waiting are buttons behind the tab at the left edge.
 *   npm run playable -- <folder>    write it somewhere else
 * Try it: npx http-server build/playable
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/** Addresses that begin at the root of a web server become addresses beside the page, so that the files can lie in any folder. */
export const beside = (text: string): string =>
  text.replaceAll(/(["'`])\/(assets|viro)\//g, '$1./$2/').replaceAll(/`\/(\$\{file\}`)/g, '`./$1');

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
  // The name of Expo's folder begins with a line, and some hosts keep such names for themselves. The name of its one script never changes, so a
  // browser would go on with the old game after an update: ours carries a sum of what is inside.
  const [script, ...more] = readdirSync(join(folder, '_expo/static/js/web'));
  if (!script || more.length) throw new Error('Expo has written another number of scripts than one');
  const code = beside(readFileSync(join(folder, '_expo/static/js/web', script), 'utf8'));
  const name = `game-${createHash('sha256').update(code).digest('hex').slice(0, 10)}.js`;
  writeFileSync(join(folder, name), code);
  const html = readFileSync(join(folder, 'index.html'), 'utf8').replace(`/_expo/static/js/web/${script}`, name);
  writeFileSync(join(folder, 'game.html'), html);
  rmSync(join(folder, '_expo'), { recursive: true });
  const words = JSON.parse(readFileSync(at('words.json'), 'utf8'));
  writeFileSync(join(folder, 'index.html'), page(readFileSync(at('page.html'), 'utf8'), words));
  console.log(`Ready: ${folder}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build(resolve(process.argv[2] ?? at('../../build/playable')));
