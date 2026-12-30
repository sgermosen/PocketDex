/**
 * The game as plain files for any web server, to show it to people without a phone: npm run playable
 * Writes build/playable: index.html is a page with a phone in it, game.html the game alone. Nobody is asked for anything over the network, so everybody
 * plays as a guest, and what they do stays in their browser. Walking and waiting are buttons in the tab at the left edge.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Addresses that begin at the root of a web server become addresses beside the page, so that the files can lie in any folder. */
export function beside(text) {
  return text
    .replaceAll(/(["'`])\/(assets|viro|_expo)\//g, '$1./$2/')
    .replaceAll(/`\/\$\{file\}`/g, '`./${file}`');
}

function build(folder) {
  const app = fileURLToPath(new URL('../apps/mobile/', import.meta.url));
  rmSync(folder, { recursive: true, force: true });
  const { status } = spawnSync('node', ['scripts/harness.mjs', 'export', '--output-dir', folder], {
    cwd: app,
    stdio: 'inherit',
    env: { ...process.env, EXPO_PUBLIC_API_URL: 'https://offline.invalid' },
  });
  if (status) process.exit(status);
  const scripts = join(folder, '_expo/static/js/web');
  const texts = [join(folder, 'index.html'), ...readdirSync(scripts).map((name) => join(scripts, name))];
  for (const file of texts) writeFileSync(file, beside(readFileSync(file, 'utf8')));
  renameSync(join(folder, 'index.html'), join(folder, 'game.html'));
  writeFileSync(join(folder, 'index.html'), readFileSync(new URL('playable.html', import.meta.url), 'utf8'));
  console.log(`Ready: ${folder}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  build(process.argv[2] ?? fileURLToPath(new URL('../build/playable', import.meta.url)));
