/** Asset packs and pictures made on the phone, as files. */

import { hash32 } from '@game/core';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { AssetSource } from '../../contracts/services.ts';
import type { PackFiles } from '../assets/packs.ts';

/**
 * iOS puts everything outside the cache folder into the family's cloud backup, and packs can be loaded again at any
 * time. Android's backup rules leave packs out anyway, and there the system empties the cache folder more eagerly.
 */
const packs = new Directory(Platform.OS === 'ios' ? Paths.cache : Paths.document, 'packs');
const partial = (name: string): File => new File(packs, `${name}.part`);
const ready = (name: string): File => new File(packs, name);

export const packFiles: PackFiles = {
  has(name, bytes) {
    const file = ready(name);
    return file.exists && file.size === bytes;
  },
  async load(address, name) {
    packs.create({ intermediates: true, idempotent: true });
    const file = partial(name);
    if (file.exists) file.delete();
    await File.downloadFileAsync(address, file, { idempotent: true });
  },
  hash: (name) => partial(name).digest('SHA-256'),
  async keep(name) {
    await partial(name).move(ready(name), { overwrite: true });
  },
  discard(name) {
    const file = partial(name);
    if (file.exists) file.delete();
  },
  remove(name) {
    const file = ready(name);
    if (file.exists) file.delete();
  },
  list: () => (packs.exists ? packs.list().map((entry) => entry.name) : []),
  uri: (name) => ready(name).uri,
  space: () => Paths.availableDiskSpace,
};

const made = (): Directory => new Directory(Paths.cache, 'made');
function partsOf(name: string): { safe: string; ending: string } {
  const [, base = name, ending = 'glb'] = /^(.*)\.([a-z0-9]+)$/i.exec(name) ?? [];
  return { safe: base.replace(/[^a-z0-9_-]+/gi, '-'), ending };
}

/**
 * The 3D view remembers files by their address, so changed bytes need a new name. The older versions are deleted: what
 * is on the screen has already been read.
 */
export async function temporary(name: string, bytes: Uint8Array): Promise<AssetSource> {
  const folder = made();
  folder.create({ intermediates: true, idempotent: true });
  const { safe, ending } = partsOf(name);
  const file = new File(folder, `${safe}.${fingerprint(bytes)}.${ending}`);
  if (!file.exists || file.size !== bytes.length) await file.write(bytes);
  for (const old of folder.list()) {
    if (old instanceof File && old.name.startsWith(`${safe}.`) && old.name !== file.name) old.delete();
  }
  return { uri: file.uri };
}

/** All versions of it. It never waits in between: whoever writes a file at the same time finds it afterwards. */
export async function discard(name: string, keep: readonly string[] = []): Promise<void> {
  const folder = made();
  if (!folder.exists) return;
  const start = name.endsWith('*') ? name.slice(0, -1) : `${partsOf(name).safe}.`;
  for (const old of folder.list()) {
    if (!(old instanceof File) || !old.name.startsWith(start)) continue;
    if (!keep.some((one) => old.name.startsWith(one))) old.delete();
  }
}

/** Reads a file that the 3D engine has written where it likes, and takes it away from there. */
export async function pickUp(path: string): Promise<Uint8Array> {
  const file = new File(path.startsWith('file:') ? path : `file://${encodeURI(path)}`);
  try {
    return await file.bytes();
  } finally {
    if (file.exists) file.delete();
  }
}

/** Pictures of the stage are JPEG, drawn ones PNG. */
export const pictureType = (uri: string): string => (/\.jpe?g$/i.test(uri) ? 'image/jpeg' : 'image/png');

/** Lets the family choose a folder and puts a copy there. false = they closed the question. */
export async function copyToChosenFolder(uri: string): Promise<boolean> {
  const folder = await Directory.pickDirectoryAsync().catch(() => null);
  if (!folder) return false;
  const picture = new File(uri);
  await folder.createFile(picture.name, pictureType(uri)).write(await picture.bytes());
  return true;
}

function fingerprint(bytes: Uint8Array): string {
  let hash = bytes.length;
  // a sample is enough to tell two versions apart, and map chunks have megabytes
  const stride = Math.max(1, Math.floor(bytes.length / 4096));
  for (let i = 0; i < bytes.length; i += stride) hash = Math.imul(hash ^ bytes[i]!, 0x01000193) >>> 0;
  return hash32('file', hash, bytes.length).toString(36);
}
