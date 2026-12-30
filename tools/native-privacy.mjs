/**
 * Looks into a finished app and refuses permissions, trackers and background work that nobody decided on.
 * Libraries like to bring such things along silently. Rules: apps/mobile/privacy-rules.json.
 *
 *   node tools/native-privacy.mjs --apk=app-release.apk      needs ANDROID_HOME
 *        --mapping=<mapping.txt of the same build>           names of the classes before R8 made them short
 *   node tools/native-privacy.mjs --app=Mirabrilla.app       needs macOS
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * Names of the classes that a piece of Android code (classes.dex) really contains, as "Lcom/example/Thing;". What it only mentions does not count:
 * the camera mentions Google's scanner, although it was built without it.
 */
export function classesIn(dex) {
  const at = (offset) => dex.readUInt32LE(offset);
  const [strings, types, count, classes] = [0x3c, 0x44, 0x60, 0x64].map(at);
  return Array.from({ length: count }, (_, i) => {
    const type = at(classes + i * 32);
    let start = at(strings + at(types + type * 4) * 4);
    // in front of the text stands its length, in as many bytes as it needs
    while (dex[start] & 0x80) start++;
    return dex.toString('latin1', start + 1, dex.indexOf(0, start + 1));
  });
}

/** The same names out of the list of R8, which gives most classes a short one: "com.example.Thing -> a.b:" */
export const classesBefore = (mapping) =>
  [...mapping.matchAll(/^(\S+) -> \S+:$/gm)].map(([, name]) => `L${name.replaceAll('.', '/')};`);

/** A <meta-data> entry spans two lines: its name, then its value. */
function isOffInManifest(manifest, name) {
  const lines = manifest.split('\n');
  const at = lines.findIndex((line) => line.includes('android:name') && line.includes(`"${name}"`));
  return at >= 0 && /android:value[^\n]*="?false"?/.test(lines[at + 1] ?? '');
}

/** permissions and manifest: the texts of `aapt2 dump permissions` and `aapt2 dump xmltree`. classes: the names of all classes in one text. */
export function androidProblems({ permissions, manifest, classes = '' }, rules) {
  const problems = [];
  const asked = [...permissions.matchAll(/uses-permission(?:-sdk-23)?: name='([^']+)'/g)].map((m) => m[1]);
  const own = (name) => rules.ownPermissions.some((ending) => name.endsWith(`.${ending}`));
  for (const name of new Set(asked)) if (!(name in rules.permissions) && !own(name)) problems.push(`asks for ${name}`);
  for (const code of rules.forbiddenCode) {
    if (manifest.includes(code)) problems.push(`declares ${code}`);
    else if (classes.includes(`L${code.replaceAll('.', '/')}/`)) problems.push(`contains ${code}`);
  }
  for (const [name, why] of Object.entries(rules.mustBeOff))
    if (!isOffInManifest(manifest, name)) problems.push(`does not switch off ${name}: ${why}`);
  if (/android:allowBackup[^\n]*=true/.test(manifest)) problems.push('lets the system copy its data to a cloud backup');
  if (/android:usesCleartextTraffic[^\n]*=true/.test(manifest)) problems.push('allows connections without encryption');
  if (/android:debuggable[^\n]*=true/.test(manifest)) problems.push('can be debugged');
  return problems;
}

/** plist: the content of Info.plist. frameworks: names of everything that is linked or embedded. */
export function iosProblems({ plist, frameworks }, rules) {
  const problems = [];
  for (const [key, text] of Object.entries(plist)) {
    if (!/^NS\w+UsageDescription$/.test(key) || key in rules.usageDescriptions) continue;
    // a library with its own text would replace our "never"
    if (!(key in rules.neverAsked) || !/\bnever\b/.test(text)) problems.push(`asks for ${key}`);
  }
  for (const mode of plist.UIBackgroundModes ?? [])
    if (!rules.backgroundModes.includes(mode)) problems.push(`works in the background (${mode})`);
  for (const [name, why] of Object.entries(rules.mustBeOff))
    if (plist[name] !== false) problems.push(`does not switch off ${name}: ${why}`);
  if (plist.NSAppTransportSecurity?.NSAllowsArbitraryLoads) problems.push('allows connections without encryption');
  for (const name of rules.forbiddenFrameworks)
    if (frameworks.some((f) => f.includes(name))) problems.push(`contains ${name}`);
  return problems;
}

function readAndroid(apk, mapping) {
  const tools = join(process.env.ANDROID_HOME ?? '', 'build-tools');
  const newest = readdirSync(tools)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .at(-1);
  const aapt = (...args) => execFileSync(join(tools, newest, 'aapt2'), args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  const entries = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n');
  const classes = entries
    .filter((name) => /^classes\d*\.dex$/.test(name))
    .flatMap((name) => classesIn(execFileSync('unzip', ['-p', apk, name], { maxBuffer: 1 << 30 })));
  const before = mapping ? classesBefore(readFileSync(mapping, 'utf8')) : [];
  return {
    permissions: aapt('dump', 'permissions', apk),
    manifest: aapt('dump', 'xmltree', '--file', 'AndroidManifest.xml', apk),
    classes: [...classes, ...before].join('\n'),
  };
}

function readIos(app) {
  const plist = JSON.parse(
    execFileSync('plutil', ['-convert', 'json', '-o', '-', join(app, 'Info.plist')], { encoding: 'utf8' }),
  );
  const embedded = existsSync(join(app, 'Frameworks')) ? readdirSync(join(app, 'Frameworks')) : [];
  const linked = execFileSync('otool', ['-L', join(app, plist.CFBundleExecutable)], { encoding: 'utf8' }).split('\n');
  return { plist, frameworks: [...embedded, ...linked] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const rules = JSON.parse(
    readFileSync(fileURLToPath(new URL('../apps/mobile/privacy-rules.json', import.meta.url)), 'utf8'),
  );
  const apk = option('apk');
  const app = option('app');
  if (!apk && !app) throw new Error('Needs --apk or --app. See the top of this file.');
  const problems = apk
    ? androidProblems(readAndroid(apk, option('mapping')), rules.android)
    : iosProblems(readIos(app), rules.ios);
  for (const problem of problems)
    console.log(`::error::The app ${problem}, which apps/mobile/privacy-rules.json does not allow.`);
  if (!problems.length) console.log('The app asks only for what we decided, and contains no known tracker.');
  process.exit(problems.length ? 1 : 0);
}
