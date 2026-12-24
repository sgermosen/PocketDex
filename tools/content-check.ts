/**
 * `npm run content:check`: validates all authored data and the look recipes that belong to it.
 *   --texts-only      do not ask for look recipes
 *   --all-files       also read globe and festival files that are not listed in an index.ts yet
 *   --only=<word>     show only problems whose place contains this word
 */
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { FestivalModule, RealmModule } from '@game/content';
import { assemble, rawContent, validateContent } from '@game/content';

const root = fileURLToPath(new URL('../packages/content/', import.meta.url));
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);

async function load<T>(folder: string): Promise<T[]> {
  const out: T[] = [];
  for (const file of readdirSync(`${root}src/${folder}`).filter((f) => f.endsWith('.ts') && f !== 'index.ts')) {
    try {
      out.push((await import(pathToFileURL(`${root}src/${folder}/${file}`).href)) as T);
    } catch (e) {
      console.log(`ERROR   ${folder}/${file}: ${(e as Error).message}`);
    }
  }
  return out;
}
const raw = process.argv.includes('--all-files')
  ? assemble(await load<RealmModule>('realms'), await load<FestivalModule>('festivals'))
  : rawContent;

const problems = validateContent(raw);
const missing = (kind: string, ids: string[]): void => {
  for (const id of ids)
    if (!existsSync(`${root}looks/${kind}/${id}.json`))
      problems.push({ level: 'error', where: `look ${kind}/${id}`, message: 'has no recipe yet' });
};
if (!process.argv.includes('--texts-only')) {
  missing(
    'creatures',
    raw.species.map((s) => s.id),
  );
  missing('props', [...new Set(raw.realms.flatMap((r) => r.props.map((p) => p.id)))]);
  missing(
    'avatar',
    raw.cosmetics.flatMap((c) => (c.style.model ? [c.style.model] : [])),
  );
}

const words = only
  ? [
      only,
      ...raw.species.filter((s) => s.realm === only || s.eventId === only).map((s) => s.id),
      ...raw.realms.filter((r) => r.id === only).flatMap((r) => r.stages.map((s) => s.id)),
    ]
  : [];
const shown = only ? problems.filter((p) => words.some((w) => p.where.split(/[\s/]/).includes(w))) : problems;
for (const p of shown) console.log(`${p.level === 'error' ? 'ERROR  ' : 'warning'} ${p.where}: ${p.message}`);
const errors = shown.filter((p) => p.level === 'error').length;
console.log(
  `${raw.species.length} creatures, ${raw.realms.length} globes, ${raw.events.length} festivals, ${raw.quests.length} quests, ${raw.items.length} items, ${raw.cosmetics.length} cosmetics: ${errors} errors, ${shown.length - errors} warnings`,
);
process.exit(errors ? 1 : 0);
