/**
 * `npm run playable`: the game as plain files for any web server, to show it to people without a phone. Output: build/playable.
 * index.html is a page with a phone on it, game.html the game alone. Nobody is asked anything over the network, so everybody plays as a guest, and
 * what they do stays in their browser. Walking and waiting are buttons behind the tab at the left edge.
 *   npm run playable -- <folder>    write it somewhere else
 * Try it: npx http-server build/playable
 */
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { content } from '@game/content';
import type { AssetManifest, SignedManifest } from '@game/core';
import { activeEvents, DAY } from '@game/core';
import { transform } from 'esbuild';
import { isStarted } from '../started.mjs';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const run = promisify(execFile);

/** Addresses that begin at the root of a web server become addresses beside the page, so that the files can lie in any folder. */
export const beside = (text: string): string =>
  text.replaceAll(/(["'`])\/(assets|viro)\//g, '$1./$2/').replaceAll(/(=>\s*`)\/(\$\{\w+\}`)/g, '$1./$2');

/** These travel in packs and are asked for by name: "./assets/…/snoozle.0c5e….webp" becomes window.files["0c5e1b2a.webp"]. Letters stay files. */
const PACKED = /\.(webp|png|glb|data)$/;
const PACK_BYTES = 4_000_000;

/** Hosts that look into every file before a page may be shared know this kind of sound, and not the one of the app. */
const HEARD: Record<string, string> = { '.m4a': '.mp3' };

/** Voices and small noises are needed at once and there are hundreds of them, so they travel in the packs too. Music comes when it is played. */
const NOISE_BYTES = 128_000;

/** The page has no server that could send the guests of a festival. Those of the next weeks are in it, otherwise eggs stand there. */
const DAYS = 35;
export const festivals = (now: number): string[] => [
  ...new Set(
    Array.from({ length: DAYS }, (_, day) => activeEvents(content, { now: now + day * DAY, tz: 0 }))
      .flat()
      .map(({ id }) => id),
  ),
];
/** What our server would answer, by the last part of its address: the signed list, and each file of these packs by its sum. */
export function answers(assets: string, packs: readonly string[]): Array<{ name: string; bytes: Buffer }> {
  const list = readFileSync(join(assets, 'manifest.json'));
  const signed = JSON.parse(list.toString()) as SignedManifest;
  const { packs: known } = JSON.parse(signed.payload) as AssetManifest;
  const files = known.filter(({ id }) => packs.includes(id)).flatMap((pack) => pack.files);
  return [
    { name: 'manifest', bytes: list },
    ...files.map(({ path, sha256 }) => ({ name: sha256, bytes: readFileSync(join(assets, path)) })),
  ];
}

/** Short names, so that people can read the list. The old ones have the sum of what is inside in them. */
export function shorter(
  code: string,
  files: readonly string[],
  noises: ReadonlySet<string> = new Set(),
): { code: string; names: Map<string, string> } {
  const names = new Map<string, string>();
  for (const file of files) {
    const sum = file.match(/\.([0-9a-f]{32})\.\w+$/)?.[1];
    if (!sum) throw new Error(`${file} has no sum in its name`);
    names.set(file, `${sum.slice(0, 8)}${HEARD[extname(file)] ?? extname(file)}`);
  }
  if (new Set(names.values()).size < names.size) throw new Error('Two files would get the same name');
  const call = (literal: string, file: string): string => {
    const name = names.get(file);
    if (!name) return literal;
    return PACKED.test(name) || noises.has(file) ? `window.files["${name}"]` : `"./${name}"`;
  };
  return { code: code.replaceAll(/["'`]\.\/(assets\/[^"'`]+)["'`]/g, call), names };
}

/** Puts files into packs, one after the other. A pack is closed when it is full. */
export function intoPacks(files: ReadonlyArray<{ name: string; bytes: Buffer }>, most = PACK_BYTES): string[] {
  const packs: Array<Record<string, string>> = [];
  let room = 0;
  for (const { name, bytes } of files) {
    const base64 = bytes.toString('base64');
    if (room < base64.length) {
      packs.push({});
      room = most;
    }
    packs[packs.length - 1]![name] = base64;
    room -= base64.length;
  }
  return packs.map((pack) => JSON.stringify(pack));
}

/** boot.js with the names of this build in it. */
export function boot(template: string, packs: ReadonlyArray<{ name: string; bytes: number }>, game: string): string {
  return template.replace("['{{packs}}']", () => JSON.stringify(packs)).replace('{{game}}', () => game);
}
/** The page around the phone is dark and the game is not, so a browser would paint a white sheet until the first picture. */
// a second click on a word marks it, and nobody wants blue words in a game
const NIGHT = '<style>html{background:#262a5c}body{-webkit-user-select:none;user-select:none}</style>';
const WAIT =
  '<div style="position:fixed;inset:auto 25% 50%;height:10px;border-radius:5px;background:#ffffff33;overflow:hidden"><div id="bar" style="width:0;height:100%;border-radius:5px;background:#ffc857"></div></div>';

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

/** Turns sounds into the other kind, a few at the same time. */
async function sounds(pairs: ReadonlyArray<readonly string[]>): Promise<void> {
  const left = [...pairs];
  const worker = async (): Promise<void> => {
    for (let pair = left.pop(); pair; pair = left.pop()) {
      const [from, to] = pair as [string, string];
      await run('ffmpeg', ['-v', 'error', '-i', from, '-c:a', 'libmp3lame', '-q:a', '7', '-map_metadata', '-1', to]);
    }
  };
  await Promise.all(Array.from({ length: 3 }, worker));
}

async function build(folder: string): Promise<void> {
  rmSync(folder, { recursive: true, force: true });
  const { status } = spawnSync(process.execPath, ['scripts/harness.mjs', 'play', '--output-dir', folder], {
    cwd: at('../../apps/mobile'),
    stdio: 'inherit',
    env: { ...process.env, EXPO_PUBLIC_API_URL: 'https://offline.invalid' },
  });
  if (status !== 0) process.exit(status ?? 1);
  // The name of Expo's folder begins with a line, and some hosts keep such names for themselves. The name of its one script never changes, so a
  // browser would go on with the old game after an update: ours carries a sum of what is inside.
  const [script, ...more] = readdirSync(join(folder, '_expo/static/js/web'));
  if (!script || more.length) throw new Error('Expo has written another number of scripts than one');
  const read = (file: string): Buffer => readFileSync(join(folder, file));
  const all = readdirSync(join(folder, 'assets'), { recursive: true, encoding: 'utf8', withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(folder.length + 1)
        .split(sep)
        .join('/'),
    );
  const noises = new Set(
    all.filter((file) => extname(file) in HEARD && statSync(join(folder, file)).size < NOISE_BYTES),
  );
  const { code: long, names } = shorter(beside(read(`_expo/static/js/web/${script}`).toString()), all, noises);
  const sum = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 8);

  const changed = [...names].filter(([file, name]) => extname(file) !== extname(name));
  await sounds(changed.map((pair) => pair.map((one) => join(folder, one))));
  const engine = 'viro/viro-web.data';
  const packed = [
    { name: basename(engine), bytes: read(engine) },
    ...answers(at('../../build/assets'), festivals(Date.now())),
    ...[...names].filter(([, name]) => PACKED.test(name)).map(([file, name]) => ({ name, bytes: read(file) })),
    ...[...noises].map((file) => ({ name: names.get(file)!, bytes: read(names.get(file)!) })),
  ].sort((a, b) => (a.name < b.name ? -1 : 1));
  const packs = intoPacks(packed).map((text) => ({ name: `files-${sum(text)}.json`, bytes: text.length, text }));
  for (const { name, text } of packs) writeFileSync(join(folder, name), text);
  for (const file of noises) rmSync(join(folder, names.get(file)!));
  for (const [file, name] of names)
    if (!PACKED.test(name) && extname(file) === extname(name)) renameSync(join(folder, file), join(folder, name));
  // Expo has made it short already, this takes away the rest of what only people read
  const { code } = await transform(long, { minify: true, legalComments: 'eof', target: 'es2022' });
  const game = `game-${sum(code)}.js`;
  writeFileSync(join(folder, game), code);

  const start = boot(
    readFileSync(at('boot.js'), 'utf8'),
    packs.map(({ name, bytes }) => ({ name, bytes })),
    game,
  );
  const html = read('index.html')
    .toString()
    .replace(
      /<script src="[^"]*" defer><\/script>/,
      `${NIGHT}<link rel="preload" as="script" href="${game}"><script type="module">\n${start}</script>`,
    )
    .replace('<div id="root"></div>', `<div id="root">${WAIT}</div>`);
  if (!html.includes(game) || !html.includes('id="bar"')) throw new Error('The page of Expo looks different now');
  writeFileSync(join(folder, 'game.html'), html);
  for (const done of ['_expo', 'assets', 'metadata.json', engine]) rmSync(join(folder, done), { recursive: true });
  const words = JSON.parse(readFileSync(at('words.json'), 'utf8'));
  writeFileSync(join(folder, 'index.html'), page(readFileSync(at('page.html'), 'utf8'), words));
  console.log(`Ready: ${folder}`);
}

if (isStarted(import.meta.url)) await build(resolve(process.argv[2] ?? at('../../build/playable')));
