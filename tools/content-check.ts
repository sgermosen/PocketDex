/**
 * `npm run content:check`: validates all authored data and the look recipes that belong to it.
 *   --texts-only      do not ask for look recipes
 *   --complete        a missing look recipe is an error. Releases use this; until then the backlog keeps track of them
 *   --all-files       also read globe and festival files that are not listed in an index.ts yet
 *   --only=<word>     show only problems whose place contains this word
 *   --language=es     check the texts of another language: nothing missing, lengths, words
 *   --freeze          write down the ids of this version. From then on none of them may change: do it for every version that people get
 *   --frozen          an id that was not written down yet is an error
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { FestivalModule, Ids, RealmModule } from '@game/content';
import {
  assemble,
  goneIds,
  idsOf,
  missingTexts,
  rawContent,
  translateContent,
  translations,
  validateContent,
} from '@game/content';

const root = fileURLToPath(new URL('../packages/content/', import.meta.url));
const RELEASED = `${root}released-ids.json`;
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
const authored = process.argv.includes('--all-files')
  ? assemble(await load<RealmModule>('realms'), await load<FestivalModule>('festivals'))
  : rawContent;

const language = process.argv.find((a) => a.startsWith('--language='))?.slice(11) ?? 'en';
const texts = translations[language];
const raw = texts ? translateContent(authored, texts) : authored;
const problems = validateContent(raw, language);
if (texts)
  for (const where of missingTexts(authored, texts))
    problems.push({ level: 'error', where: `${language} ${where}`, message: 'has no translation' });
const released = JSON.parse(readFileSync(RELEASED, 'utf8')) as Ids;
problems.push(...goneIds(raw, released));
if (process.argv.includes('--freeze') && !problems.some((p) => p.level === 'error'))
  writeFileSync(RELEASED, `${JSON.stringify(idsOf(raw), null, 2)}\n`);
else if (process.argv.includes('--frozen') && JSON.stringify(idsOf(raw)) !== JSON.stringify(released))
  problems.push({
    level: 'error',
    where: 'released-ids.json',
    message: 'does not know this version yet: npm run content:check -- --freeze',
  });
const level = process.argv.includes('--complete') ? 'error' : 'warning';
const missing = (kind: string, ids: string[]): void => {
  for (const id of ids)
    if (!existsSync(`${root}looks/${kind}/${id}.json`))
      problems.push({ level, where: `look ${kind}/${id}`, message: 'has no recipe yet' });
};
if (!process.argv.includes('--texts-only') && !texts) {
  missing(
    'creatures',
    raw.species.map((s) => s.id),
  );
  // clothes need no recipe: the app draws them, and its test keeper.test.ts makes sure of it
  missing('props', [...new Set(raw.realms.flatMap((r) => r.props.map((p) => p.id)))]);
}

const words = only
  ? [
      only,
      ...raw.species.filter((s) => s.realm === only || s.eventId === only).map((s) => s.id),
      ...raw.realms.filter((r) => r.id === only).flatMap((r) => [...r.stages, ...r.props].map((one) => one.id)),
      ...raw.events.filter((e) => e.id === only).flatMap((e) => e.quests.map((q) => q.id)),
    ]
  : [];
const shown = only ? problems.filter((p) => words.some((w) => p.where.split(/[\s/:]/).includes(w))) : problems;
for (const p of shown) console.log(`${p.level === 'error' ? 'ERROR  ' : 'warning'} ${p.where}: ${p.message}`);
const errors = shown.filter((p) => p.level === 'error').length;
console.log(
  `${raw.species.length} creatures, ${raw.realms.length} globes, ${raw.events.length} festivals, ${raw.quests.length} quests, ${raw.items.length} items, ${raw.cosmetics.length} cosmetics: ${errors} errors, ${shown.length - errors} warnings`,
);
process.exit(errors ? 1 : 0);
