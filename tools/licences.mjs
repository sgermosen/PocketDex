/**
 * Licences of everything that is shipped.
 *   node tools/licences.mjs           writes docs/THIRD_PARTY.md and apps/mobile/assets/licences.data
 *   node tools/licences.mjs --check   fails when a licence is not allowed, or when one of the two files is out of date
 *
 * The document lists everything, for us. The data has the notices of what is inside the app, for the screen "Credits".
 * Build tools (dev dependencies) are not shipped and only have to be free of charge.
 * npm does not know what the native libraries carry along. That stands in tools/licences/by-hand.json.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCUMENT = 'docs/THIRD_PARTY.md';
const DATA = 'apps/mobile/assets/licences.data';
const BY_HAND = 'tools/licences/by-hand.json';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(`${root}${path}`, 'utf8');
const unique = (items) => [...new Set(items)];

/** The text of each one lies in tools/licences/texts/. */
export const ALLOWED = new Set([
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
  // Only asks to publish changes to its own files; we use it unchanged (CSS tool inside the bundlers, list of web addresses in OkHttp).
  'MPL-2.0',
  // Native parts of the app
  'BSL-1.0',
  'NCSA',
  'MIT-Modern-Variant',
  'Unicode-3.0',
  'FTL',
  'IJG',
  'libpng-2.0',
  'dtoa',
  'blessing',
  'DNG SDK License Agreement',
  // Not open source, but free of charge inside of an app: there is no other way to the shop, the messages and the AR of Android.
  'Android Software Development Kit License',
  'Play Integrity API Terms of Service',
  'ARCore Additional Terms of Service',
  'Google APIs Terms of Service',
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

const FONTS = 'node_modules/@expo-google-fonts/';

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
const OWNER =
  /^\W*(?:©|\([cC]\)\s+\d)|\bCopyright:?\s+(?:\([cC]\)|©|[\d<]|(?!(?:Licen[cs]e|Notice|Holder|Owner|Statement))[A-Z])/;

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

/** For whoever names a licence without bringing its text along. */
function generalText(licence) {
  const texts = licence.split(/\s+AND\s+/).map((name) => {
    const file = `tools/licences/texts/${name}.txt`;
    if (existsSync(`${root}${file}`)) return notice(read(file)).text;
    throw new Error(`${file} is missing. Take it from https://github.com/spdx/license-list-data/tree/main/text`);
  });
  return texts.join('\n\n');
}

/** One entry of the credits. `files` are its own notices, `standsBehind` is named when nobody else is. */
function credit({ name, licence, owners = [], files, standsBehind = name }) {
  const own = files.map((file) => notice(read(file)));
  const named = unique([...owners, ...own.flatMap((each) => each.owners)]);
  const text = unique(own.map((each) => each.text).filter(Boolean)).join('\n\n');
  return { licence, name, owners: named.length ? named : [standsBehind], text: text || generalText(licence) };
}

const nameOf = (place, info) => info.name ?? place.slice(place.lastIndexOf('node_modules/') + 13);

function licenceOf(place, info) {
  if (info.license) return info.license;
  if (!existsSync(`${root}${place}/package.json`)) return 'UNKNOWN';
  const { license, licenses } = JSON.parse(read(`${place}/package.json`));
  return typeof license === 'string' ? license : (license?.type ?? licenses?.map((l) => l.type).join(' OR ') ?? 'UNKNOWN');
}

/** The files of a package with its notices. Next to LICENSE-MIT the one for the other choice does not count. */
function noticeFiles(place, licence) {
  const files = readdirSync(`${root}${place}`, { withFileTypes: true })
    .filter((file) => file.isFile() && /^(?:licen[cs]e|copying|notice)/i.test(file.name))
    .map((file) => file.name)
    .sort();
  const ofChoice = files.filter((file) => file.toUpperCase().includes(`-${licence.toUpperCase()}`));
  return (ofChoice.length ? ofChoice : files).map((file) => `${place}/${file}`);
}

/** "Felix <felix@example.com>" or { "name": "Felix" } */
function authorOf(place) {
  const { author } = JSON.parse(read(`${place}/package.json`));
  return (author?.name ?? author)?.replace(/\s*[<(].*/, '');
}

/** "baloo-2" is "Baloo 2" for people. */
const fontName = (place) =>
  place
    .slice(FONTS.length)
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');

function packageCredit(place, info) {
  const licence = chosen(licenceOf(place, info));
  const name = place.startsWith(FONTS) ? fontName(place) : nameOf(place, info);
  return credit({ name, licence, files: noticeFiles(place, licence), standsBehind: authorOf(place) });
}

const byName = (a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1);

/** The fonts first, then packages and native parts together. */
function creditsOf(lock, places, native) {
  const packages = (some) => some.map((place) => packageCredit(place, lock.packages[place])).sort(byName);
  const isFont = (place) => place.startsWith(FONTS);
  const byHand = Object.values(native).flat().map(({ notice: file, ...part }) => credit({ ...part, files: file ? [`tools/licences/${file}`] : [] }));
  return [...packages(places.filter(isFont)), ...[...packages(places.filter((place) => !isFont(place))), ...byHand].sort(byName)];
}

/** Two texts are the same when only line breaks and the heading differ: "MIT License", "The MIT License (MIT)" or none. */
const gist = (text) => text.replace(/^.{0,120}?(?=Permission|Redistribution)/s, '').replace(/\s+/g, '');

function dataFile(credits) {
  const texts = [];
  const places = new Map();
  const parts = credits.map(({ text, ...part }) => {
    const words = gist(text);
    if (!places.has(words)) places.set(words, texts.push(text) - 1);
    return JSON.stringify({ ...part, text: places.get(words) });
  });
  const lines = (items) => `[\n${items.join(',\n')}\n]`;
  // the same package in two versions
  return `{"parts":${lines(unique(parts))},"texts":${lines(texts.map((text) => JSON.stringify(text)))}}\n`;
}
