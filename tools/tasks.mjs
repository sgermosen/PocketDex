/**
 * The backlog in tasks/*.md.
 *   npm run tasks                       open tasks, grouped by tier
 *   npm run tasks -- --tier haiku       only what this tier may do (cheaper tiers included)
 *   npm run tasks -- --area content     only one area
 *   npm run tasks -- next local         the next free task for a small local model, with its full text
 *   npm run tasks -- show T-012         one task
 *   npm run tasks -- check              validates every file (used by CI)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('../tasks/', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));
const TIERS = ['local', 'haiku', 'sonnet', 'opus', 'human'];
const SIZES = ['S', 'M', 'L'];
const AREAS = ['content', 'art', 'sound', 'app', 'server', 'admin', 'tools', 'docs', 'ops', 'translation'];
const STATES = ['open', 'taken', 'done'];
const FIELDS = ['id', 'title', 'tier', 'size', 'area', 'status', 'needs', 'files', 'verify'];
const SECTIONS = ['## Goal', '## Steps', '## Done when'];

/** The small subset of YAML that task files use: strings and one-line lists. */
function parse(file) {
  const text = readFileSync(join(folder, file), 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) return { file, body: text, problems: ['has no front matter'] };
  const task = { file, body: match[2].trim(), problems: [] };
  for (const line of match[1].split('\n')) {
    const at = line.indexOf(':');
    if (at < 0) continue;
    const key = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    task[key] = value.startsWith('[')
      ? value
          .slice(1, -1)
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      : value.replace(/^(['"])(.*)\1$/, '$2');
  }
  return task;
}

const tasks = readdirSync(folder)
  .filter((f) => /^T-\d+.*\.md$/.test(f))
  .map(parse)
  .sort((a, b) => String(a.id).localeCompare(String(b.id)));
const byId = new Map(tasks.map((t) => [t.id, t]));

function check() {
  for (const t of tasks) {
    const bad = (message) => t.problems.push(message);
    for (const f of FIELDS) if (t[f] === undefined || t[f] === '') bad(`misses "${f}"`);
    if (!TIERS.includes(t.tier)) bad(`unknown tier "${t.tier}"`);
    if (!SIZES.includes(t.size)) bad(`unknown size "${t.size}"`);
    if (!AREAS.includes(t.area)) bad(`unknown area "${t.area}"`);
    if (!STATES.includes(t.status)) bad(`unknown status "${t.status}"`);
    if (!t.file.startsWith(t.id)) bad('the file name must start with the id');
    if (tasks.filter((o) => o.id === t.id).length > 1) bad('id is used twice');
    for (const n of t.needs ?? []) if (!byId.has(n)) bad(`needs unknown task ${n}`);
    for (const s of SECTIONS) if (!t.body.includes(s)) bad(`misses the section "${s}"`);
    if (t.tier === 'local' && t.size !== 'S') bad('tasks for local models must be size S');
    if (t.status !== 'done') {
      for (const f of t.files ?? []) {
        const path = f.replace(/ \(new\)$/, '');
        if (path === f && !path.includes('*') && !existsSync(join(root, path)))
          bad(`names a file that does not exist: ${f}`);
      }
    }
  }
  const broken = tasks.filter((t) => t.problems.length);
  for (const t of broken) for (const p of t.problems) console.log(`${t.file}: ${p}`);
  console.log(`${tasks.length} tasks, ${broken.length} with problems`);
  process.exit(broken.length ? 1 : 0);
}

const free = (t) => t.status === 'open' && (t.needs ?? []).every((n) => byId.get(n)?.status === 'done');
const print = (t) => {
  console.log(
    `\n${t.id} · ${t.title}\ntier ${t.tier} · size ${t.size} · ${t.area}\nfiles: ${(t.files ?? []).join(', ')}\nverify: ${t.verify}\n\n${t.body}\n`,
  );
};

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
if (args[0] === 'check') check();
else if (args[0] === 'show') print(byId.get(args[1]) ?? { id: args[1], title: 'not found', body: '' });
else if (args[0] === 'next') {
  const task = tasks.find((t) => free(t) && t.tier === (args[1] ?? 'local'));
  if (task) print(task);
  else console.log(`No free task for "${args[1] ?? 'local'}".`);
} else {
  const highest = option('--tier');
  const area = option('--area');
  for (const tier of TIERS) {
    if (highest && (tier === 'human' ? highest !== 'human' : TIERS.indexOf(tier) > TIERS.indexOf(highest))) continue;
    const rows = tasks.filter((t) => t.tier === tier && t.status !== 'done' && (!area || t.area === area));
    if (!rows.length) continue;
    console.log(`\n${tier.toUpperCase()}`);
    for (const t of rows) {
      const waits = (t.needs ?? []).filter((n) => byId.get(n)?.status !== 'done');
      const note = t.status === 'taken' ? ' (taken)' : waits.length ? ` (waits for ${waits.join(', ')})` : '';
      console.log(`  ${t.id}  ${t.size}  ${String(t.area).padEnd(11)}  ${t.title}${note}`);
    }
  }
  const done = tasks.filter((t) => t.status === 'done').length;
  console.log(`\n${tasks.length - done} open, ${done} done. Details: npm run tasks -- show <id>`);
}
