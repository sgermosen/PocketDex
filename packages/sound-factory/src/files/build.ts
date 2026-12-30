/** Makes all files that are missing or out of date, and the index that tells the app about them. */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AudioEntry, AudioId } from '../ids.ts';
import { MUSIC_IDS, SOUND_IDS } from '../ids.ts';
import { ffmpegVersion } from './ffmpeg.ts';
import type { Finished, Made } from './make.ts';
import { makeAll } from './pool.ts';
import { fileName, groupOf, variationsOf } from './render.ts';
import { cacheKey } from './sources.ts';

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUILD = join(PACKAGE, '..', '..', 'build');
export const OUTPUT = join(BUILD, 'assets', 'audio');
/** Finished sounds by the hash of what they were made from. */
const CACHE = join(BUILD, 'cache', 'sounds');
/** Previews and pictures, ignored by git. */
export const SCRATCH = join(PACKAGE, 'out');

/** Music first: the long jobs must not be the last ones. */
export const ALL_IDS: readonly AudioId[] = [...MUSIC_IDS, ...SOUND_IDS];

const round = (value: number, digits: number): number => Number(value.toFixed(digits));

export function indexOf(all: readonly Made[]): AudioEntry[] {
  return ALL_IDS.flatMap((id) => {
    const own = all.filter((made) => made.id === id).sort((a, b) => a.variation - b.variation);
    const first = own[0];
    if (!first) return [];
    const seconds = round(Math.max(...own.map((made) => made.seconds)), 6);
    const variations = own.map((made) => fileName(id, made.variation));
    return {
      id,
      file: variations[0]!,
      seconds,
      // the edit list of the file already leaves out everything around the loop
      loop: first.loop ? { start: 0, end: seconds } : null,
      group: groupOf(id),
      variations,
      gainDb: round(first.gainDb, 1),
      ...(first.bpm === undefined ? {} : { bpm: round(first.bpm, 3) }),
      ...(first.beatsPerBar === undefined ? {} : { beatsPerBar: first.beatsPerBar }),
    };
  });
}

function openCache(ids: readonly AudioId[], encoder: string, fresh: boolean) {
  mkdirSync(CACHE, { recursive: true });
  const known = new Set(fresh ? [] : readdirSync(CACHE));
  // all keys at once: who edits a recipe during a build must not get the old sound under the new key
  const keys = new Map(ids.map((id) => [id, cacheKey(id, encoder)]));
  const place = (id: AudioId, variation: number): { file: string; facts: string } => {
    const base = `${id}.${variation + 1}.${keys.get(id)}`;
    return { file: `${base}.m4a`, facts: `${base}.json` };
  };
  return {
    read(id: AudioId): Finished[] | null {
      const places = Array.from({ length: variationsOf(id) }, (_, variation) => place(id, variation));
      if (!places.every(({ file, facts }) => known.has(file) && known.has(facts))) return null;
      return places.map(({ file, facts }) => ({
        made: JSON.parse(readFileSync(join(CACHE, facts), 'utf8')) as Made,
        file: readFileSync(join(CACHE, file)),
      }));
    },
    write(id: AudioId, finished: readonly Finished[]): void {
      for (const name of readdirSync(CACHE)) if (name.startsWith(`${id}.`)) rmSync(join(CACHE, name));
      for (const { made, file } of finished) {
        const { file: sound, facts } = place(id, made.variation);
        writeFileSync(join(CACHE, sound), file);
        writeFileSync(join(CACHE, facts), JSON.stringify(made));
      }
    },
  };
}

export interface BuildOptions {
  threads: number;
  /** Ignores the cache. */
  fresh?: boolean;
  say?: (line: string) => void;
}

/** Makes what is needed and returns all files of `ids` by name. */
export async function makeSounds(
  ids: readonly AudioId[],
  { threads, fresh = false, say = () => undefined }: BuildOptions,
): Promise<Map<string, Finished>> {
  const cache = openCache(ids, await ffmpegVersion(), fresh);
  const all = new Map<string, Finished>();
  const keep = (finished: readonly Finished[]): void => {
    for (const one of finished) all.set(fileName(one.made.id, one.made.variation), one);
  };
  const missing = ids.filter((id) => {
    const stored = cache.read(id);
    if (stored) keep(stored);
    return !stored;
  });
  say(`${ids.length - missing.length} sounds are up to date, ${missing.length} have to be made in ${threads} threads`);
  let count = 0;
  await makeAll(missing, threads, (id, finished) => {
    cache.write(id, finished);
    keep(finished);
    count++;
    if (groupOf(id) === 'music' || count % 25 === 0 || count === missing.length)
      say(`${String(count).padStart(4)} / ${missing.length}  ${id}`);
  });
  return all;
}

/** Writes the folder that the app bundles. Files that nobody needs any more disappear. */
export function writeFolder(sounds: ReadonlyMap<string, Finished>): AudioEntry[] {
  mkdirSync(OUTPUT, { recursive: true });
  for (const name of readdirSync(OUTPUT)) if (name.endsWith('.m4a') && !sounds.has(name)) rmSync(join(OUTPUT, name));
  for (const [name, { file }] of sounds) writeFileSync(join(OUTPUT, name), file);
  const index = indexOf([...sounds.values()].map(({ made }) => made));
  const lines = index.map((entry) => `  ${JSON.stringify(entry)}`);
  writeFileSync(join(OUTPUT, 'index.json'), `[\n${lines.join(',\n')}\n]\n`);
  return index;
}
