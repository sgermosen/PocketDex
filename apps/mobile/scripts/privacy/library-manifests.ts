import { type Dirent, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

/** One file out of a zip archive (an .aar is one), read by the table at its end. null = not in it. */
export function fromZip(zip: Buffer, name: string): string | null {
  const END_OF_TABLE = 0x06054b50;
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== END_OF_TABLE) end--;
  if (end < 0) return null;
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  for (let entry = 0; entry < count; entry++) {
    const method = zip.readUInt16LE(at + 10);
    const packedSize = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const skipped = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    const start = zip.readUInt32LE(at + 42);
    if (zip.toString('utf8', at + 46, at + 46 + nameLength) === name) {
      const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
      const packed = zip.subarray(from, from + packedSize);
      return (method === 0 ? packed : inflateRawSync(packed)).toString('utf8');
    }
    at += 46 + nameLength + skipped;
  }
  return null;
}

export const permissionsIn = (manifest: string): string[] =>
  [...manifest.matchAll(/<uses-permission(?:-sdk-23)?\s[^>]*android:name="([^"]+)"/g)].map((match) => match[1] ?? '');

/** Debug builds may ask for more (the menu of React Native); examples and templates never end up in an app. */
const NOT_SHIPPED = new Set([
  'node_modules',
  'debug',
  'debugOptimized',
  'androidTest',
  'test',
  'example',
  'template',
  'build',
]);

function manifestsBelow(folder: string): string[] {
  const texts: string[] = [];
  for (const entry of readdirSync(folder, { withFileTypes: true }) as Dirent[]) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      if (!NOT_SHIPPED.has(entry.name)) texts.push(...manifestsBelow(path));
    } else if (entry.name === 'AndroidManifest.xml') texts.push(readFileSync(path, 'utf8'));
    else if (entry.name.endsWith('.aar')) texts.push(fromZip(readFileSync(path), 'AndroidManifest.xml') ?? '');
  }
  return texts;
}

/** Libraries of others that only the build downloads, and what they ask for. Not complete: tools/native-privacy.mjs looks into the finished app and has taught us these. */
const DOWNLOADED: Record<string, string[]> = {
  'com.android.installreferrer:installreferrer': [
    'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
  ],
};

/** Permission → library that declares it. packages: name → folder, from the root of the repository. */
export function broughtByLibraries(root: string, packages: Map<string, string>): Map<string, string> {
  const brought = new Map<string, string>();
  for (const [name, folder] of packages) {
    const script = buildScript(root, folder);
    for (const [library, permissions] of Object.entries(DOWNLOADED))
      if (script.includes(library)) for (const permission of permissions) brought.set(permission, name);
    // most libraries have one folder "android", Expo keeps some in "local-maven-repo" next to it
    for (const part of ['android', 'local-maven-repo']) {
      const path = join(root, folder, part);
      if (!existsSync(path)) continue;
      for (const permission of manifestsBelow(path).flatMap(permissionsIn))
        if (!brought.has(permission)) brought.set(permission, name);
    }
  }
  return brought;
}

const buildScript = (root: string, folder: string): string => {
  const path = join(root, folder, 'android/build.gradle');
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
};

export const switchesIn = (script: string): string[] =>
  [...script.matchAll(/(?:findProperty|hasProperty)\(\s*["']([^"']+)["']/g)].map((match) => match[1] ?? '');

/**
 * Switch → library that would read it, if it were built here. Expo delivers its libraries finished, and a finished library has made up its mind: it
 * contains everything, whatever our settings say. fromSource: `expo.autolinking.android.buildFromSource` of the app.
 */
export function deafSwitches(root: string, packages: Map<string, string>, fromSource: string[]): Map<string, string> {
  const deaf = new Map<string, string>();
  for (const [name, folder] of packages) {
    const module = join(root, folder, 'expo-module.config.json');
    if (!existsSync(module) || !JSON.parse(readFileSync(module, 'utf8')).android?.publication) continue;
    if (fromSource.some((pattern) => new RegExp(`^(?:${pattern})$`).test(name))) continue;
    for (const key of switchesIn(buildScript(root, folder))) deaf.set(key, name);
  }
  return deaf;
}
