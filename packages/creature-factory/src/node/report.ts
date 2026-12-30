import type { AssetPack } from '@game/core';
import type { Problem } from '../check/problem.ts';
import type { AssetEntry } from './output.ts';
import type { Recipe } from './recipes.ts';

export interface Reported {
  recipe: Recipe;
  problems: Problem[];
  /** false when the files of the last time are still right. */
  built: boolean;
  /** Byte for byte what the last published version has. */
  published?: boolean;
  entry?: AssetEntry;
}

export interface Report {
  reported: readonly Reported[];
  entries: readonly AssetEntry[];
  packs: readonly AssetPack[];
  version: string;
  seconds: number;
}

const megabytes = (bytes: number): string => `${(bytes / 1e6).toFixed(1)} MB`;
const middle = (values: number[]): number => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Prints what happened. Returns the number of recipes with errors. */
export function printReport({ reported, entries, packs, version, seconds }: Report): number {
  const sorted = [...reported].sort((a, b) => (a.recipe.id < b.recipe.id ? -1 : 1));
  const messages = (level: Problem['level'], word: string) =>
    sorted.flatMap(({ recipe, problems }) =>
      problems.filter((p) => p.level === level).map((p) => `${word} ${recipe.kind}/${recipe.id}: ${p.message}`),
    );
  const [warnings, errors] = [messages('warning', 'warning'), messages('error', 'ERROR  ')];
  for (const line of [...warnings, ...errors]) console.log(line);

  const largest = [...entries].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
  const built = reported.filter((r) => r.built).length;
  const published = reported.filter((r) => r.published).length;
  const broken = reported.filter((r) => r.problems.some((p) => p.level === 'error')).length;
  console.log(
    [
      '',
      `${built} built, ${reported.length - built - reported.filter((r) => !r.entry).length} unchanged` +
        `${published ? ` (${published} from the published version)` : ''}, ` +
        `${broken} with errors, ${warnings.length} warnings, ${seconds.toFixed(1)} s`,
      `${entries.length} models: typically ${Math.round(middle(entries.map((e) => e.bytes)) / 1000)} KB and ` +
        `${middle(entries.map((e) => e.triangles))} triangles; largest ` +
        largest.map((e) => `${e.id} ${Math.round(e.bytes / 1000)} KB`).join(', '),
      `packs ${version}: ${packs.map((p) => `${p.id} ${megabytes(p.bytes)}`).join(', ')}`,
    ].join('\n'),
  );
  return broken;
}
