/** Keeps region packs on disk. The same folder can be given to the "files" provider of another server. */
import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import type { AtlasPack } from '@game/core';

export interface PackStore {
  /** null when there is no pack, or when it cannot be read. */
  read(id: string): Promise<AtlasPack | null>;
  write(pack: AtlasPack): Promise<void>;
}

const pack = promisify(gzip);
const unpack = promisify(gunzip);

/**
 * Linux notes at every file when somebody has read it last. In a folder with a whole country exactly those squares would stand out in which
 * families play, so the system is asked to leave it. It only does that for the owner of a file, and a map is better than none.
 */
const readWithoutTrace = (path: string): Promise<Buffer | null> =>
  readFile(path, { flag: constants.O_RDONLY | constants.O_NOATIME })
    .catch(() => readFile(path))
    .catch(() => null);

/** folder/12/x/y.json.gz, or .json for packs that somebody made by hand. */
export function packFolder(folder: string): PackStore {
  const pathOf = (id: string): string => {
    if (!/^12\/\d{1,4}\/\d{1,4}$/.test(id)) throw new RangeError('There is no such map tile');
    return join(folder, `${id}.json`);
  };
  return {
    async read(id) {
      const path = pathOf(id);
      const compressed = await readWithoutTrace(`${path}.gz`);
      const plain = compressed ? null : await readWithoutTrace(path);
      try {
        const text = compressed ? await unpack(compressed) : plain;
        if (!text) return null;
        const value = JSON.parse(text.toString('utf8')) as AtlasPack;
        return isPack(value, id) ? value : null;
      } catch {
        // half a file, for example after a power cut: as good as none
        return null;
      }
    },
    async write(value) {
      const path = `${pathOf(value.id)}.gz`;
      await mkdir(dirname(path), { recursive: true });
      const draft = `${path}.${randomBytes(6).toString('hex')}.tmp`;
      try {
        await writeFile(draft, await pack(JSON.stringify(value)));
        await rename(draft, path);
      } finally {
        await rm(draft, { force: true });
      }
    },
  };
}

function isPack(value: AtlasPack, id: string): boolean {
  const lists = [value.roads, value.parks, value.water, value.buildings, value.spots];
  return value.id === id && lists.every(Array.isArray) && Boolean(value.attribution) && value.fetchedAt >= 0;
}
