/** Makes all files that are missing or out of date, and the index that tells the app about them. */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AudioEntry, AudioId } from '../ids.ts';
import { MUSIC_IDS, SOUND_IDS } from '../ids.ts';
import { ffmpegVersion } from './ffmpeg.ts';
import type { Made, Task } from './make.ts';
import { makeAll } from './pool.ts';
import { fileName, groupOf, variationsOf } from './render.ts';
import { cacheKey } from './sources.ts';

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUTPUT = join(PACKAGE, '..', '..', 'build', 'assets', 'audio');
/** Scratch space of this package, ignored by git: finished sounds by content, pictures, previews. */
export const SCRATCH = join(PACKAGE, 'out');
const CACHE = join(SCRATCH, 'cache');

/** Music first: the long jobs must not be the last ones. */
export const ALL_IDS: readonly AudioId[] = [...MUSIC_IDS, ...SOUND_IDS];
export const tasksOf = (ids: readonly AudioId[]): Task[] =>
  ids.flatMap((id) => Array.from({ length: variationsOf(id) }, (_, variation) => ({ id, variation })));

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
      // the edit list of the file has already removed everything around the loop
      loop: first.loop ? { start: 0, end: seconds } : null,
      group: groupOf(id),
      variations,
      gainDb: round(Math.min(...own.map((made) => made.gainDb)), 1),
      ...(first.bpm === undefined ? {} : { bpm: first.bpm }),
      ...(first.beatsPerBar === undefined ? {} : { beatsPerBar: first.beatsPerBar }),
    };
  });
}

interface Stored {
  file: string;
  facts: string;
}

function openCache(encoder: string, fresh: boolean) {
  mkdirSync(CACHE, { recursive: true });
  const known = new Set(fresh ? [] : readdirSync(CACHE));
  const place = ({ id, variation }: Task): Stored => {
    const base = `${id}.${variation + 1}.${cacheKey(id, encoder)}`;
    return { file: `${base}.m4a`, facts: `${base}.json` };
  };
  return {
    read(task: Task): { made: Made; file: Buffer } | null {
      const { file, facts } = place(task);
      if (!known.has(file) || !known.has(facts)) return null;
      return {
        made: JSON.parse(readFileSync(join(CACHE, facts), 'utf8')) as Made,
        file: readFileSync(join(CACHE, file)),
      };
    },
    write(made: Made, content: Buffer): void {
      const { file, facts } = place(made);
      const older = `${made.id}.${made.variation + 1}.`;
      for (const name of readdirSync(CACHE)) if (name.startsWith(older)) rmSync(join(CACHE, name));
      writeFileSync(join(CACHE, file), content);
      writeFileSync(join(CACHE, facts), JSON.stringify(made));
    },
  };
}

export interface BuildOptions {
  threads: number;
  /** Ignores the cache. */
  fresh?: boolean;
  say?: (line: string) => void;
}

/** Renders what is needed and returns all sounds of `ids` with their files. */
export async function makeSounds(
  ids: readonly AudioId[],
  { threads, fresh = false, say = () => undefined }: BuildOptions,
): Promise<Map<string, { made: Made; file: Buffer }>> {
  const cache = openCache(await ffmpegVersion(), fresh);
  const all = new Map<string, { made: Made; file: Buffer }>();
  const missing: Task[] = [];
  for (const task of tasksOf(ids)) {
    const stored = cache.read(task);
    if (stored) all.set(fileName(task.id, task.variation), stored);
    else missing.push(task);
  }
  say(`${all.size} sounds are up to date, ${missing.length} have to be made in ${threads} threads`);
  let count = 0;
  await makeAll(missing, threads, (made, file) => {
    cache.write(made, file);
    all.set(fileName(made.id, made.variation), { made, file });
    count++;
    if (groupOf(made.id) === 'music' || count % 50 === 0 || count === missing.length)
      say(`${String(count).padStart(4)} / ${missing.length}  ${made.id}`);
  });
  return all;
}

/** Writes the folder that the app bundles. Files that nobody needs any more disappear. */
export function writeFolder(sounds: ReadonlyMap<string, { made: Made; file: Buffer }>): AudioEntry[] {
  mkdirSync(OUTPUT, { recursive: true });
  for (const name of readdirSync(OUTPUT)) if (name.endsWith('.m4a') && !sounds.has(name)) rmSync(join(OUTPUT, name));
  for (const [name, { file }] of sounds) writeFileSync(join(OUTPUT, name), file);
  const index = indexOf([...sounds.values()].map(({ made }) => made));
  writeFileSync(
    join(OUTPUT, 'index.json'),
    `[\n${index.map((entry) => `  ${JSON.stringify(entry)}`).join(',\n')}\n]\n`,
  );
  return index;
}
