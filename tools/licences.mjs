/**
 * Licences of everything that is shipped.
 *   node tools/licences.mjs           writes docs/THIRD_PARTY.md and apps/mobile/assets/licences.data
 *   node tools/licences.mjs --check   fails when a licence is not allowed, or when one of the two files is out of date
 *
 * The document lists everything, for us. The data has the notices of what is inside the app, for the screen "Credits".
 * Build tools (dev dependencies) are not shipped and only have to be free of charge.
 * npm does not know whose libraries and code its packages carry along. That stands in tools/licences/by-hand.json.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = 'apps/mobile';
const BY_HAND = 'tools/licences/by-hand.json';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(`${root}${path}`, 'utf8');
const unique = (items) => [...new Set(items)];
/** `localeCompare` would sort differently on another machine. */
const compare = (a, b) => (a < b ? -1 : Number(a > b));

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
  'PostgreSQL',
  // Only asks to publish changes to its own files; we use it unchanged (CSS tool inside the bundlers, list of web addresses in OkHttp).
  'MPL-2.0',
  'BSL-1.0',
  'NCSA',
  'MIT-Modern-Variant',
  'Unicode-3.0',
  'libpng-2.0',
  'dtoa',
  'blessing',
  // Asks for nothing. Its text here is one plain sentence, because its own words do not belong into a game for children.
  'WTFPL',
  // A finished program only has to carry one sentence of these four. Their texts are that sentence and the way to the rest.
  'FTL',
  'IJG',
  'DNG SDK License Agreement',
  'CC-BY-3.0-US',
  // Not open source, but free of charge inside an app. There is no other way to the shop, the messages and the AR of Android.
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

/** And yet inside. The bundler puts `require` of the first and all of the second at the top of every bundle, the third draws in the browser. */
const ALSO_INSIDE = ['@expo/cli', '@react-native/js-polyfills', '@reactvision/viro-web-renderer'];

/** Of "(MIT OR GPL-3.0)" the first side that is allowed counts for us, "MIT AND OFL-1.1" needs both. */
const chosen = (licence) =>
  licence
    .replace(/^\((.*)\)$/, '$1')
    .split(/\s+OR\s+/)
    .find((choice) => choice.split(/\s+AND\s+/).every((part) => ALLOWED.has(part)));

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
export function notice(file) {
  const lines = file
    .replaceAll('\r', '')
    // speaks about the owner in the line above
    .replace(/\n[\s/*]*(?=all rights reserved\.?$)/gim, ' ')
    .split('\n')
    // the whole file is a comment
    .map((line) => line.trim().replace(/^\/\/ ?/, ''))
    // a line drawn under a heading
    .filter((line) => !/^[-=*]{3,}$/.test(line));
  const names = lines.filter((line) => OWNER.test(line)).map((line) => line.replace(/^\* /, ''));
  const paragraphs = lines
    .filter((line) => !OWNER.test(line))
    .join('\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim());
  // "Copyright (c) <year> <owner>" is a form that nobody has filled in
  return { owners: names.filter((line) => !/<year>/i.test(line)), text: paragraphs.filter(Boolean).join('\n\n') };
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

/** One entry of the credits. `files` are its own notices, `standsBehind` looks for somebody when they name nobody. */
function credit({ name, licence, owners = [], files, standsBehind }) {
  const own = files.map((file) => notice(read(file)));
  const named = unique([...owners, ...own.flatMap((each) => each.owners)]);
  const text = unique(own.map((each) => each.text).filter(Boolean)).join('\n\n');
  return {
    licence,
    name,
    owners: named.length ? named : [standsBehind?.() ?? name],
    text: text || generalText(licence),
  };
}

const nameOf = (place, info) => info.name ?? place.slice(place.lastIndexOf('node_modules/') + 13);

function licenceOf(place, info) {
  if (info.license) return info.license;
  if (!existsSync(`${root}${place}/package.json`)) return 'UNKNOWN';
  const { license, licenses } = JSON.parse(read(`${place}/package.json`));
  return typeof license === 'string'
    ? license
    : (license?.type ?? licenses?.map((l) => l.type).join(' OR ') ?? 'UNKNOWN');
}

/** The files of a package with its notices. Next to LICENSE-MIT the one for the other choice does not count. */
function noticeFiles(place, licence) {
  const files = readdirSync(`${root}${place}`, { withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => file.name)
    .filter((name) => /^(?:licen[cs]e|copying|notice)/i.test(name) && !/\.(?:[cm]?[jt]sx?|json)$/i.test(name))
    .sort();
  const ofChoice = files.filter((file) => file.toUpperCase().includes(`-${licence.toUpperCase()}`));
  return (ofChoice.length ? ofChoice : files).map((file) => `${place}/${file}`);
}

/** The author in package.json, "Felix <felix@example.com>" or { "name": "Felix" }, or the comment at the top of the code. */
function authorOf(place) {
  const { author } = JSON.parse(read(`${place}/package.json`));
  if (author) return (author.name ?? author).replace(/\s*[<(].*/, '');
  const code = [`${place}/index.js`, `${place}/src/index.js`].filter((file) => existsSync(`${root}${file}`));
  return code.flatMap((file) => notice(read(file).split('*/')[0]).owners)[0];
}

/** People know "@expo-google-fonts/baloo-2" as "Baloo 2". */
const titleOf = (name) =>
  /^@expo-google-fonts\//.test(name)
    ? name.replace(/^.*\//, '').replace(/(?:^|-)./g, (first) => first.replace('-', ' ').toUpperCase())
    : name;

function packageCredit(place, info) {
  const licence = chosen(licenceOf(place, info));
  const files = noticeFiles(place, licence);
  return credit({ name: titleOf(nameOf(place, info)), licence, files, standsBehind: () => authorOf(place) });
}

const partCredit = ({ notice: file, ...part }) => credit({ ...part, files: file ? [`tools/licences/${file}`] : [] });

/** The fonts first, because everybody sees them. Then packages and what they carry along, by name. */
function creditsOf(lock, places, carried) {
  const isFont = ({ licence }) => licence.includes('OFL-1.1');
  const credits = [
    ...places.map((place) => packageCredit(place, lock.packages[place])),
    ...Object.values(carried).flat().map(partCredit),
  ].sort((a, b) => compare(a.name.toLowerCase(), b.name.toLowerCase()));
  return [...credits.filter(isFont), ...credits.filter((each) => !isFont(each))];
}

/** "MIT License" or "(The MIT License)" at the top: names a licence and nobody. */
const HEADING = /^(?:(?=.{0,30}\n).*(?:licen[cs]e|\(MIT\)).*\n\n)+/i;
/** What makes two texts the same. Their headings, line breaks and quotation marks do not. */
const wordsOf = (text) => text.replace(HEADING, '').replace(/[^\p{L}\p{N}]+/gu, '');

function dataFile(credits) {
  const texts = [];
  const places = new Map();
  const parts = credits.map(({ text, ...part }) => {
    const words = wordsOf(text);
    if (!places.has(words)) places.set(words, texts.push(text) - 1);
    return JSON.stringify({ ...part, text: places.get(words) });
  });
  const lines = (items) => `[\n${items.join(',\n')}\n]`;
  // a package that is there in two versions is named once
  return `{"parts":${lines(unique(parts))},"texts":${lines(texts.map((text) => JSON.stringify(text)))}}\n`;
}

/** Everything that npm installs for people who use the app, the server or the console. */
function shipped(lock, places) {
  const rows = new Map();
  for (const [place, info] of Object.entries(lock.packages)) {
    const onlyBuilds = info.dev || info.devOptional;
    if (!place.includes('node_modules/') || info.link || (onlyBuilds && !places.includes(place))) continue;
    const name = nameOf(place, info);
    const row = rows.get(name) ?? { name, versions: new Set(), licences: new Set() };
    row.versions.add(info.version);
    row.licences.add(licenceOf(place, info));
    rows.set(name, row);
  }
  return [...rows.values()].sort((a, b) => compare(a.name, b.name));
}

const documentFile = (packages, carried) => `# Third-party software

Generated by \`node tools/licences.mjs\`. Everything below is shipped with the app, the server or the console, or is needed to run them.
Map data in region packs: © OpenStreetMap contributors, Open Database License. Fonts: Baloo 2 and Nunito, SIL Open Font License.
Names and places of towns: a selection of GeoNames (https://www.geonames.org), some in other spellings, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).

The notices of everything inside the app are in \`apps/mobile/assets/licences.data\`, for the screen "Credits".

| Package | Version | Licence |
|---|---|---|
${packages.map(({ name, versions, licences }) => `| ${name} | ${[...versions].sort().join(', ')} | ${[...licences].join(', ')} |`).join('\n')}

## What packages of the app carry along

npm does not know these, so they are listed by hand in \`${BY_HAND}\`.

| Part | Licence | Comes with | Address |
|---|---|---|---|
${Object.entries(carried)
  .flatMap(([from, parts]) =>
    parts.map(({ name, licence, address }) => `| ${name} | ${licence} | ${from} | ${address} |`),
  )
  .join('\n')}
`;

const refused = (packages, carried) =>
  [
    ...packages.flatMap(({ name, licences }) => [...licences].map((licence) => ({ name, licence }))),
    ...Object.values(carried).flat(),
  ]
    .filter(({ licence }) => !chosen(licence))
    .map(({ name, licence }) => `Check by hand: ${name} has the licence "${licence}"`);

/** The list by hand must know every package that says it carries others along, and none that has left the app. */
function unsettled(lock, places, carried) {
  const inside = new Map(places.map((place) => [nameOf(place, lock.packages[place]), place]));
  const bringsList = (place) => readdirSync(`${root}${place}`).some((file) => /^third.?party/i.test(file));
  return [
    ...Object.keys(carried)
      .filter((name) => !inside.has(name))
      .map((name) => `${name} is no longer in the app. Take what it carried along out of ${BY_HAND}`),
    ...[...inside]
      .filter(([name, place]) => !carried[name] && bringsList(place))
      .map(([name]) => `${name} brings a list of third parties along. Put them into ${BY_HAND}`),
  ];
}

function main(check) {
  const lock = JSON.parse(read('package-lock.json'));
  const carried = JSON.parse(read(BY_HAND));
  const places = unique([...reachable(lock, APP), ...ALSO_INSIDE.map((name) => placeOf(lock, APP, name))]);
  const packages = shipped(lock, places);
  const problems = places.every((place) => existsSync(`${root}${place}`))
    ? [...refused(packages, carried), ...unsettled(lock, places, carried)]
    : ['Packages are missing. Run: npm ci'];
  if (!problems.length) {
    const files = {
      'docs/THIRD_PARTY.md': documentFile(packages, carried),
      'apps/mobile/assets/licences.data': dataFile(creditsOf(lock, places, carried)),
    };
    for (const [file, text] of Object.entries(files))
      if (!check) writeFileSync(`${root}${file}`, text);
      else if (!existsSync(`${root}${file}`) || read(file) !== text)
        problems.push(`${file} is out of date. Run: node tools/licences.mjs`);
  }
  for (const problem of problems) console.log(problem);
  process.exitCode = problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.includes('--check'));
