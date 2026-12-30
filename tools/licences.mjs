/**
 * Licences of everything that is shipped.
 *   node tools/licences.mjs           writes docs/THIRD_PARTY.md (everything) and apps/mobile/assets/licences.data (the app, with the notices)
 *   node tools/licences.mjs --check   fails when a licence is missing or not allowed, or when one of the two files is out of date
 * Build tools (dev dependencies) are not shipped and only have to be free of charge.
 * Fonts and native libraries are unknown to npm: they stand in tools/licences/by-hand.json.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(`${root}${path}`, 'utf8');

const ALLOWED = new Set([
  'MIT',
  'MIT-0',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'Unlicense',
  'CC0-1.0',
  'CC-BY-4.0',
  'Python-2.0',
  'Zlib',
  'OFL-1.1',
  'WTFPL',
  'PostgreSQL',
  // Only asks to publish changes to its own files; we use it unchanged (CSS tool inside the bundlers).
  'MPL-2.0',
]);

/** Only builds the app, together with everything it needs. One too many here hides somebody's notice, one too few does no harm. */
const ONLY_BUILDS = [
  /^@babel\/(?!runtime$)/,
  /^@expo\/(cli$|config|metro)/,
  /^@react-native\/(babel|codegen$|community-cli-plugin$|dev-middleware$|gradle-plugin$)/,
  /^@types\//,
  /^babel-/,
  /^hermes-(compiler|estree|parser)$/,
  /^metro/,
  /^react-devtools-core$/,
];

/** And yet inside: the bundler puts `require` of the first and all of the second at the top of every bundle. */
const TOP_OF_EVERY_BUNDLE = ['node_modules/@expo/cli', 'node_modules/@react-native/js-polyfills'];

/** Of "(MIT OR GPL-3.0)" the first side that is allowed counts for us, "MIT AND OFL-1.1" needs both. */
const chosen = (licence) =>
  licence
    .replace(/[()]/g, '')
    .split(/\s+OR\s+/)
    .find((choice) => choice.split(/\s+AND\s+/).every((part) => ALLOWED.has(part.trim())));

/** The place in the lock file that Node takes when a file in `folder` asks for `name`: the nearest node_modules upwards. */
function placeOf(lock, folder, name) {
  for (let at = folder; ; at = posix.dirname(at)) {
    const place = posix.join(at, 'node_modules', name);
    if (lock.packages[place]) return place;
    if (at === '.') throw new Error(`package-lock.json does not know "${name}", which ${folder} needs`);
  }
}

/** Every package that `from` brings into the app, as its place in the lock file. Packages of our own are only a way to others. */
export function reachable(lock, from) {
  const found = new Set();
  const folders = [from];
  for (const folder of folders)
    for (const name of Object.keys(lock.packages[folder].dependencies ?? {})) {
      if (ONLY_BUILDS.some((pattern) => pattern.test(name))) continue;
      const place = placeOf(lock, folder, name);
      const { link, resolved, optional } = lock.packages[place];
      if (optional || found.has(place)) continue;
      found.add(place);
      folders.push(link ? resolved : place);
    }
  return [...found].filter((place) => !lock.packages[place].link);
}

/** "Copyright (c) 2019 Paul", "Copyright 2014-present Facebook", "© Red Hat", "Port to TypeScript Copyright Isaac": such a line names an owner. */
const OWNER = /^\W*©|\bCopyright:?\s+(?:\([cC]\)|©|[\d<]|(?!(?:Licen[cs]e|Notice|Holder|Owner|Statement))[A-Z])/;

/** Separates the owners from the text, because hundreds of packages share the same few texts. Paragraphs stay: somebody reads this on a phone. */
export function notice(text) {
  const owners = [];
  const rest = [];
  for (const line of text.split(/\r?\n/)) {
    const words = line.replace(/^\/\/ ?/, '').trim();
    if (!OWNER.test(words)) rest.push(words);
    // "Copyright (c) <year> <owner>" is a form that nobody has filled in
    else if (!/<year>/i.test(words)) owners.push(words);
  }
  const paragraphs = rest.join('\n').split(/\n{2,}/).map((paragraph) => paragraph.replace(/\s+/g, ' ').trim());
  return { owners, text: paragraphs.filter(Boolean).join('\n\n') };
}

const nameOf = (place, info) => info.name ?? place.slice(place.lastIndexOf('node_modules/') + 13);
const packageFile = (place) => JSON.parse(read(`${place}/package.json`));

function licenceOf(place, info) {
  if (info.license) return info.license;
  if (!existsSync(`${root}${place}/package.json`)) return 'UNKNOWN';
  const { license, licenses } = packageFile(place);
  return typeof license === 'string' ? license : (license?.type ?? licenses?.map((l) => l.type).join(' OR ') ?? 'UNKNOWN');
}
