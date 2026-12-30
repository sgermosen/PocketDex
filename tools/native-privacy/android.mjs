/** What a finished Android app asks for, what it contains, and what it tells Google Play about the phones that it runs on. */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classesBefore, classesIn, filesIn, pageSizeOf } from './bytes.mjs';
import { decided, leftovers } from './rules.mjs';

const SCRIPT = 'assets/index.android.bundle';
const LIBRARY = /^lib\/arm64-v8a\/.+\.so$/;
const LOCATION = /\.ACCESS_\w*LOCATION$/;

function permissionProblems(asked, rules) {
  const own = (name) => rules.ownPermissions.some((ending) => name.endsWith(`.${ending}`));
  return [...new Set(asked)]
    .filter((name) => !(name in rules.permissions) && !own(name))
    .map((name) => `asks for ${name}: apps/mobile/plugins/unwanted-permissions.json takes it out`);
}

/** Every value that is given to this name. A <meta-data> entry spans two lines: its name, then its value. */
function metaData(manifest, name) {
  const lines = manifest.split('\n');
  return lines.flatMap((line, i) =>
    line.includes('android:name') && line.includes(`"${name}"`)
      ? [lines[i + 1]?.match(/android:value\(\w+\)="?([^"\s]*)/)?.[1]]
      : [],
  );
}
const says = (manifest, name, value) => {
  const values = metaData(manifest, name);
  return values.length > 0 && values.every((one) => one === value);
};

/** Where one of these is wrong, the store does not show the game to phones that could play it, or takes no upload. No family would ever tell us. */
function phoneProblems({ badging, manifest }, rules) {
  // newer build tools say minSdkVersion, older ones sdkVersion
  const version = (name) => badging.match(new RegExp(`^(?:${name})Version:'([^']+)'`, 'm'))?.[1];
  const openGl = Number(badging.match(/uses-gl-es: '(0x[0-9a-f]+)'/)?.[1] ?? 0);
  const plugin = 'apps/mobile/plugins/family-game.ts';
  const problems = [
    ...decided('starts on Android with API level', version('sdk|minSdk'), rules.minSdk, 'apps/mobile/app.config.ts'),
    ...decided('is made for Android with API level', version('targetSdk'), rules.targetSdk, 'React Native sets it'),
    ...decided('needs OpenGL ES', `${openGl >> 16}.${openGl & 0xffff}`, rules.openGl, `NEEDED in ${plugin}`),
  ];
  // what the system concludes from a permission or from the way somebody holds the phone stands here as well
  for (const [, name] of badging.matchAll(/^\s*uses-feature: name='([^']+)'/gm))
    if (!(name in rules.features))
      problems.push(`needs ${name}, so phones without it do not find the game: add it to NOT_NEEDED in ${plugin}`);
  if (!says(manifest, 'com.google.ar.core', 'optional'))
    problems.push(
      'does not call com.google.ar.core "optional", so phones without the AR service of Google do not find the game: look at xRMode in apps/mobile/app.config.ts',
    );
  return problems;
}

/** libraries: what a phone with a processor of 64 bit loads. place: null when it is packed, because the phone unpacks it then. */
function pageProblems(libraries, { value, reason }) {
  if (!libraries.length) return ['has no libraries for processors of 64 bit, and Google Play takes none without them'];
  return libraries.flatMap(({ name, align, place }) => {
    const problems = [];
    if (align < value)
      problems.push(
        `has ${name} for memory pages of ${align} bytes, not ${value} (${reason}): what brings it along needs a newer version`,
      );
    if (place !== null && place % value)
      problems.push(
        `has ${name} at a place in the package that is not a multiple of ${value} bytes (${reason}): the Gradle plugin of Android has to be 8.5.1 or newer`,
      );
    return problems;
  });
}

/**
 * permissions, manifest and badging: the texts of `aapt2 dump permissions`, `xmltree` and `badging`. classes: the names of all classes in one text.
 * script: the JavaScript, null when there is none. libraries: [{ name, align, place }].
 */
export function androidProblems({ permissions, manifest, badging, classes, script, libraries }, all) {
  const rules = all.android;
  const asked = [...permissions.matchAll(/uses-permission(?:-sdk-23)?: name='([^']+)'/g)].map(([, name]) => name);
  const problems = permissionProblems(asked, rules);
  for (const code of rules.forbiddenCode) {
    const verb = manifest.includes(code) ? 'declares' : classes.includes(`L${code.replaceAll('.', '/')}/`) && 'contains';
    if (verb) problems.push(`${verb} ${code}: a library brings it along (docs/COMPLIANCE.md, section 5.4)`);
  }
  for (const [name, why] of Object.entries(rules.mustBeOff))
    if (!says(manifest, name, 'false')) problems.push(`does not switch off ${name}: ${why}`);
  if (/android:allowBackup[^\n]*=true/.test(manifest)) problems.push('lets the system copy its data to a cloud backup');
  if (/android:usesCleartextTraffic[^\n]*=true/.test(manifest)) problems.push('allows connections without encryption');
  if (/android:debuggable[^\n]*=true/.test(manifest)) problems.push('can be debugged');
  if (!new RegExp(`android:scheme\\(\\w+\\)="${all.link.value}"`).test(manifest))
    problems.push(`does not open links with ${all.link.value}:// (${all.link.reason}): "scheme" in apps/mobile/app.config.ts`);
  return [
    ...problems,
    ...phoneProblems({ badging, manifest }, rules),
    ...pageProblems(libraries, rules.pageSize),
    ...leftovers(script, SCRIPT, all.neverInside),
  ];
}

/** manifest: the AndroidManifest.xml that Gradle has put together out of ours and those of all libraries, for a build with LOCATION=off. */
export function withoutLocationProblems(manifest, { android }) {
  const elements = manifest.replace(/<!--.*?-->/gs, '').match(/<uses-permission[^>]*>/g) ?? [];
  const asked = elements.map((element) => element.match(/android:name="([^"]+)"/)?.[1] ?? element);
  if (!asked.length) return ['has a manifest without a single permission, so this is not the one that everything was put into'];
  return [
    ...permissionProblems(asked, android),
    ...asked.filter((name) => LOCATION.test(name)).map((name) => `asks for ${name}, although LOCATION=off`),
  ];
}

export function readAndroid(apk, mapping) {
  const tools = join(process.env.ANDROID_HOME ?? '', 'build-tools');
  const newest = readdirSync(tools)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .at(-1);
  const aapt = (...args) => execFileSync(join(tools, newest, 'aapt2'), args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  const files = [...filesIn(readFileSync(apk))];
  const named = (pattern) => files.filter(([name]) => pattern.test(name));
  const script = files.find(([name]) => name === SCRIPT)?.[1];
  return {
    permissions: aapt('dump', 'permissions', apk),
    manifest: aapt('dump', 'xmltree', '--file', 'AndroidManifest.xml', apk),
    badging: aapt('dump', 'badging', apk),
    classes: [
      ...named(/^classes\d*\.dex$/).flatMap(([, file]) => classesIn(file.read())),
      ...(mapping ? classesBefore(readFileSync(mapping, 'utf8')) : []),
    ].join('\n'),
    script: script ? script.read().toString('latin1') : null,
    libraries: named(LIBRARY).map(([name, { place, read }]) => ({ name, align: pageSizeOf(read()), place })),
  };
}
