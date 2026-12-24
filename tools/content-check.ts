/** `npm run content:check`: validates all authored data and the clay recipes that belong to it. */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rawContent, validateContent } from '@game/content';

const looks = (kind: string, id: string): string => fileURLToPath(new URL(`../packages/content/looks/${kind}/${id}.json`, import.meta.url));
const problems = validateContent(rawContent);

const missing = (kind: string, ids: string[]): void => {
  const gone = ids.filter((id) => !existsSync(looks(kind, id)));
  for (const id of gone) problems.push({ level: 'error', where: `look ${kind}/${id}`, message: 'has no recipe yet' });
};
if (!process.argv.includes('--texts-only')) {
  missing('creatures', rawContent.species.map((s) => s.id));
  missing('props', [...new Set(rawContent.realms.flatMap((r) => r.props.map((p) => p.id)))]);
  missing('avatar', rawContent.cosmetics.flatMap((c) => (c.style.model ? [c.style.model] : [])));
}

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const shown = only ? problems.filter((p) => p.where.includes(only)) : problems;
for (const p of shown) console.log(`${p.level === 'error' ? 'ERROR  ' : 'warning'} ${p.where}: ${p.message}`);
const errors = shown.filter((p) => p.level === 'error').length;
console.log(`${rawContent.species.length} creatures, ${rawContent.realms.length} globes, ${rawContent.events.length} festivals, ${rawContent.quests.length} quests, ${rawContent.items.length} items, ${rawContent.cosmetics.length} cosmetics: ${errors} errors, ${shown.length - errors} warnings`);
process.exit(errors ? 1 : 0);
