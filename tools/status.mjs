/**
 * `npm run status`: where this project stands, measured from the code and never from memory.
 * The first command of everybody who continues the work of somebody else. Needs no `npm ci`: node tools/status.mjs
 *   --details    names everything that is missing
 *   --offline    does not ask GitHub whether there is news
 *   --write      renews the table in docs/MASTER_PLAN.md
 *   --json       the same for programs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { between, measure } from './measure.mjs';
import { free, readTasks, SILENT_HOURS, silentFor } from './tasks.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const git = (...args) => {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 15_000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};

function branch(offline) {
  const shared = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).config.branch;
  const here = git('rev-parse', '--abbrev-ref', 'HEAD');
  const asked = !offline && git('fetch', '--quiet', 'origin', shared) !== null;
  const [ahead, behind] = (git('rev-list', '--left-right', '--count', `HEAD...origin/${shared}`) ?? '')
    .split(/\s+/)
    .map(Number);
  const changed = (git('status', '--porcelain') ?? '').split('\n').filter(Boolean).length;
  return { shared, here, asked, ahead, behind, changed };
}

/** The newest pages first. A page is called <date>-<letter>.md, see docs/journal/README.md. */
export function journal(root = ROOT) {
  const folder = join(root, 'docs/journal');
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => /^\d{4}-\d\d-\d\d-[a-z]+\.md$/.test(f))
    .sort()
    .reverse()
    .map((file) => {
      const text = readFileSync(join(folder, file), 'utf8');
      return {
        file: `docs/journal/${file}`,
        title: /^# (.*)$/m.exec(text)?.[1] ?? file,
        next: between(text, '\n## Next\n', '\n## ').replace('\n## Next\n', '').trim(),
      };
    });
}

const percent = (r) => (r.planned ? Math.floor((100 * r.there) / r.planned) : 100);
/** For docs/MASTER_PLAN.md, where people look who do not run commands. */
export const table = (rows, tasks) =>
  [
    '| Part | There | Planned | |',
    '|---|---|---|---|',
    ...rows.map(
      (r) => `| ${r.name} | ${r.there} | ${r.planned} | ${r.missing.length ? `${percent(r)} %` : 'complete'} |`,
    ),
    `| Tasks | ${tasks.filter((t) => t.status === 'done').length} | ${tasks.length} | ${tasks.filter((t) => t.status === 'taken').length} in work |`,
  ].join('\n');

function print({ rows, tasks, pages, tree }, details) {
  const line = (label, text) => console.log(`${label.padEnd(10)} ${text}`);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  if (tree.here !== tree.shared) {
    line('BRANCH', `You are on "${tree.here}". Everybody works on "${tree.shared}":`);
    line('', `git fetch origin ${tree.shared} && git switch ${tree.shared}`);
  } else line('branch', `${tree.shared}, the one for everybody`);
  if (tree.behind) line('', `${plural(tree.behind, 'commit')} on GitHub that you do not have: git pull --no-rebase`);
  if (tree.ahead) line('', `${plural(tree.ahead, 'commit')} that only exist here: git push`);
  if (tree.changed) line('', `${plural(tree.changed, 'changed file')} not committed`);
  if (!tree.asked) line('', 'GitHub was not asked for news');

  console.log('');
  for (const r of rows) {
    line(r.id, `${String(r.there).padStart(3)} of ${String(r.planned).padEnd(4)} ${r.name}`);
    if (details && r.missing.length) line('', `    missing: ${r.missing.join(', ')}`);
  }

  console.log('');
  const taken = tasks.filter((t) => t.status === 'taken');
  if (!taken.length) line('in work', 'nothing');
  for (const t of taken) {
    const silent = silentFor(t);
    const note =
      silent.hours >= SILENT_HOURS ? `silent for ${silent.text}: may be taken over` : `last sign ${silent.text} ago`;
    line('in work', `${t.id} ${t.title} · ${t.by} · ${note}`);
  }
  const open = tasks.filter((t) => t.tier !== 'human' && free(t, tasks));
  for (const t of open.slice(0, 5)) line('next', `${t.id} ${t.title} · ${t.tier} · ${t.size}`);
  const people = tasks.filter((t) => t.tier === 'human' && t.status !== 'done').length;
  line('', `${plural(open.length, 'free task')}, ${people} for people: npm run tasks`);

  console.log('');
  for (const page of pages.slice(0, 3)) line('journal', `${page.file} · ${page.title}`);
  if (pages[0]?.next) console.log(`\nThe last one left this for the next one:\n${pages[0].next}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const has = (name) => process.argv.includes(name);
  const state = { rows: measure(), tasks: readTasks(), pages: journal(), tree: branch(has('--offline')) };
  if (has('--json')) console.log(JSON.stringify(state, null, 2));
  else print(state, has('--details'));
  if (has('--write')) {
    const plan = join(ROOT, 'docs/MASTER_PLAN.md');
    const [from, to] = ['<!-- status:start -->', '<!-- status:end -->'];
    const text = readFileSync(plan, 'utf8');
    const fresh = text.replace(between(text, from, to), `${from}\n${table(state.rows, state.tasks)}\n`);
    if (fresh !== text) writeFileSync(plan, fresh);
  }
}
