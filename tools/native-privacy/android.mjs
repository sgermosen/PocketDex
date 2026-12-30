/** What a finished Android app asks for, what it contains, and what it tells Google Play about the phones that it runs on. */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classesBefore, classesIn, filesIn, pageSizeOf } from './bytes.mjs';
import { CONFIGURATION, decided, leftovers, TAKE_IT_OUT, unread } from './shared.mjs';

const SCRIPT = 'assets/index.android.bundle';
/** What a phone with a processor of 64 bit loads. Older phones have small memory pages for ever. */
const LIBRARY = /^lib\/arm64-v8a\/.+\.so$/;
const LOCATION = /\.ACCESS_\w*LOCATION$/;
const PLUGIN = 'apps/mobile/plugins/family-game.ts';
const FEATURES = `NOT_NEEDED in ${PLUGIN}`;
const BACKUPS = 'apps/mobile/plugins/backup-rules.ts';
/** What else hides a game in Google Play or cannot be installed everywhere. An app that says nothing about screens names all four of them here. */
const FILTERS =
  /^(?:(?:maxSdkVersion|uses-library|uses-native-library|uses-configuration|compatible-screens|supports-gl-texture):.*|supports-screens:(?! 'small' 'normal' 'large' 'xlarge'$).*)$/gm;

function permissionProblems(asked, rules) {
  if (!asked.length)
    return ['asks for nothing at all, and that cannot be: this is no list of permissions that we can read'];
  const own = (name) => rules.ownPermissions.some((ending) => name.endsWith(`.${ending}`));
  return [...new Set(asked)]
    .filter((name) => !(name in rules.permissions) && !own(name))
    .map((name) => `asks for ${name}: apps/mobile/plugins/unwanted-permissions.json takes it out`);
}

/** Is there a <meta-data> entry with this name, and does it say this wherever it is? The name alone also stands in the list of apps that ours looks for. */
function says(manifest, name, value) {
  const entries = manifest.matchAll(/E: meta-data .*\n.*:name[^=]*="([^"]*)".*\n.*:value[^=]*="?([^"\s]*)/g);
  const values = [...entries].filter((entry) => entry[1] === name).map((entry) => entry[2]);
  return values.length > 0 && values.every((found) => found === value);
}

/** Where something is wrong here, the store takes no upload or does not show the game to phones that could play it. No family would ever tell us. */
function storeProblems({ badging, manifest }, rules, link) {
  // older build tools call the first one sdkVersion
  const version = (name) => badging.match(new RegExp(`^(?:${name})Version:'([^']+)'`, 'm'))?.[1];
  const openGl = Number(badging.match(/uses-gl-es: '(0x[0-9a-f]+)'/)?.[1] ?? 0);
  // also what the system concludes from a permission stands here as needed
  const needed = [...badging.matchAll(/^\s*uses-feature(?:-sdk-23)?: name='([^']+)'/gm)].map(([, name]) => name);
  return [
    ...decided('starts from API level', version('sdk|minSdk'), rules.minSdk, `minSdkVersion in ${CONFIGURATION}`),
    ...decided('is made for API level', version('targetSdk'), rules.targetSdk, 'an update of React Native changes it'),
    ...decided('needs OpenGL ES', `${openGl >> 16}.${openGl & 0xffff}`, rules.openGl, `NEEDED next to ${FEATURES}`),
    ...needed
      .filter((name) => !(name in rules.features))
      .map((name) => `needs ${name}, so phones without it do not find the game: add it to ${FEATURES}`),
    ...(badging.match(FILTERS) ?? []).map(
      (line) =>
        `is not for every phone (${line}), and the others do not find it: take that out of its manifest in ${PLUGIN}`,
    ),
    ...(says(manifest, 'com.google.ar.core', 'optional')
      ? []
      : [
          `does not call com.google.ar.core optional, so phones without AR do not find the game: xRMode in ${CONFIGURATION}`,
        ]),
    ...(new RegExp(`android:scheme[^\\n]*="${link}"`).test(manifest)
      ? []
      : [`does not open ${link}:// links, so no invitation into a family works: scheme in ${CONFIGURATION}`]),
  ];
}

/** place: where the library begins in the package, null = packed. Then the phone unpacks it first, and the place does not matter. */
function pageProblems(libraries, { value, reason }) {
  if (!libraries.length) return ['contains no libraries for processors of 64 bit, and Google Play demands them'];
  return [
    ...libraries
      .filter(({ align }) => align < value)
      .map(
        ({ name, align }) =>
          `contains ${name} for memory pages of ${align} instead of ${value} bytes (${reason}): update what brings it along`,
      ),
    ...libraries
      .filter(({ place }) => place !== null && place % value)
      .map(
        ({ name }) =>
          `keeps ${name} at a place that is no multiple of ${value} bytes (${reason}): the Gradle plugin of Android is too old`,
      ),
  ];
}

/**
 * permissions, manifest and badging: the texts of `aapt2 dump permissions`, `xmltree` and `badging`. classes: the names of all classes in one text.
 * code: the Java code as it is, in which every text stays readable. script: the JavaScript, null = none. libraries: [{ name, align, place }].
 * link: what stands before the :// of our own links.
 */
export function androidProblems({ permissions, manifest, badging, classes, code, script, libraries }, all, { link }) {
  const rules = all.android;
  const asked = [...permissions.matchAll(/uses-permission(?:-sdk-23)?: name='([^']+)'/g)].map(([, name]) => name);
  const problems = permissionProblems(asked, rules);
  for (const name of rules.forbiddenCode) {
    if (manifest.includes(name)) problems.push(`declares ${name}: ${TAKE_IT_OUT}`);
    else if (classes.includes(`L${name.replaceAll('.', '/')}/`)) problems.push(`contains ${name}: ${TAKE_IT_OUT}`);
  }
  for (const [text, why] of Object.entries(rules.forbiddenTexts))
    if (code.includes(text)) problems.push(`contains "${text}", ${why}`);
  for (const [name, why] of Object.entries(rules.mustBeOff))
    if (!says(manifest, name, 'false')) problems.push(`does not switch off ${name} (${why}): ${CONFIGURATION}`);
  // who says nothing allows it
  if (!/android:allowBackup[^\n]*=false/.test(manifest))
    problems.push(`lets the system copy its data to a cloud backup: allowBackup in ${BACKUPS}`);
  if (!/android:dataExtractionRules[^\n]*=@/.test(manifest))
    problems.push(`lets Android 12 copy its data to another phone: dataExtractionRules in ${BACKUPS}`);
  if (/android:usesCleartextTraffic[^\n]*=true/.test(manifest))
    problems.push(`allows connections without encryption: usesCleartextTraffic in ${CONFIGURATION}`);
  if (/android:networkSecurityConfig/.test(manifest))
    problems.push(
      `has rules of its own for connections (networkSecurityConfig), and with them usesCleartextTraffic counts no more: ${TAKE_IT_OUT}`,
    );
  if (/android:debuggable[^\n]*=true/.test(manifest))
    problems.push('can be debugged: only :app:assembleRelease makes a real one');
  return [
    ...problems,
    // R8 leaves these their names, because the machine code calls them
    ...unread(classes, 'Lcom/facebook/react/bridge/', 'its classes'),
    ...unread(code, 'Lcom/facebook/react/bridge/', 'the texts of its code'),
    ...storeProblems({ badging, manifest }, rules, link),
    ...pageProblems(libraries, rules.pageSize),
    ...leftovers(script, SCRIPT, all.neverInside),
  ];
}

/** manifest: the AndroidManifest.xml of a build with LOCATION=off, after Gradle has put those of all libraries into ours. */
export function withoutLocationProblems(manifest, { android }) {
  const lines = manifest.replace(/<!--.*?-->/gs, '').match(/<uses-permission[^>]*>/g) ?? [];
  const asked = lines.map((line) => line.match(/android:name="([^"]*)"/)?.[1] ?? line);
  return [
    ...permissionProblems(asked, android),
    ...asked.filter((name) => LOCATION.test(name)).map((name) => `asks for ${name} although LOCATION=off`),
  ];
}

/** For the person who looks at a green build and ticks the list. */
export const androidFacts = ({ badging, libraries }) => [
  ...badging
    .split('\n')
    .filter((line) => /^\s*(package:|\w*[sS]dkVersion:|uses-|supports-|compatible-screens:)/.test(line)),
  ...libraries.map(
    ({ name, align, place }) => `${name}: pages of ${align}, ${place === null ? 'packed' : `at ${place}`}`,
  ),
];

export function readAndroid(apk, mapping) {
  const { ANDROID_HOME } = process.env;
  if (!ANDROID_HOME) throw new Error('Needs ANDROID_HOME, the folder of the Android SDK: aapt2 in it reads the app.');
  const tools = join(ANDROID_HOME, 'build-tools');
  const newest = readdirSync(tools)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .at(-1);
  const aapt = (...args) => execFileSync(join(tools, newest, 'aapt2'), args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  const files = [...filesIn(readFileSync(apk))];
  const like = (pattern) => files.filter(([name]) => pattern.test(name));
  const code = like(/^classes\d*\.dex$/).map(([, file]) => file.read());
  return {
    permissions: aapt('dump', 'permissions', apk),
    manifest: aapt('dump', 'xmltree', '--file', 'AndroidManifest.xml', apk),
    badging: aapt('dump', 'badging', apk),
    classes: [...code.flatMap(classesIn), ...(mapping ? classesBefore(readFileSync(mapping, 'utf8')) : [])].join('\n'),
    code: Buffer.concat(code).toString('latin1'),
    script:
      files
        .find(([name]) => name === SCRIPT)?.[1]
        .read()
        .toString('latin1') ?? null,
    libraries: like(LIBRARY).map(([name, file]) => ({ name, align: pageSizeOf(file.read()), place: file.place })),
  };
}
