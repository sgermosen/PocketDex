/** The cache key of a sound: a hash of every source file that takes part in it. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AudioId } from '../ids.ts';
import { groupOf } from './render.ts';

const SOURCES = join(dirname(fileURLToPath(import.meta.url)), '..');

const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/^(?:import|export|\}) (?!type )[^'\n]*?from '(\.[^']+)';/gm)].map((match) =>
    join(dirname(file), match[1]!),
  );

/** A file and everything that it imports, directly or not. */
export function closureOf(entries: readonly string[]): string[] {
  const seen = new Set<string>();
  const open = [...entries];
  while (open.length) {
    const file = open.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    open.push(...importsOf(file));
  }
  return [...seen].sort();
}

/** Where the recipe of a sound lives. The names of the files follow the ids and the groups. */
export function recipeOf(id: AudioId): string {
  const group = groupOf(id);
  return group === 'music'
    ? join(SOURCES, 'music', `${id.replace(/-wonder$/, '')}.ts`)
    : join(SOURCES, 'effects', `${group}.ts`);
}

const TOOLS = ['files/encode.ts', 'mix/mixer.ts', 'dsp/loudness.ts', 'dsp/dynamics.ts'].map((file) =>
  join(SOURCES, file),
);
const OWN = ['files/render.ts', 'files/make.ts', 'files/measure.ts'].map((file) => join(SOURCES, file));

const contents = new Map<string, string>();
const contentOf = (file: string): string => {
  let content = contents.get(file);
  if (content === undefined) {
    content = readFileSync(file, 'utf8');
    contents.set(file, content);
  }
  return content;
};
const keys = new Map<string, string>();

/** Changing one piece renders this piece again. Changing an instrument renders everything that plays it. */
export function cacheKey(id: AudioId, encoder: string): string {
  const recipe = recipeOf(id);
  let key = keys.get(recipe);
  if (!key) {
    const hash = createHash('sha256').update(encoder);
    for (const file of [...new Set([...closureOf([recipe, ...TOOLS]), ...OWN])].sort())
      hash.update(relative(SOURCES, file)).update('\0').update(contentOf(file)).update('\0');
    key = hash.digest('hex').slice(0, 20);
    keys.set(recipe, key);
  }
  return key;
}
