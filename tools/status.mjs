/**
 * `npm run status`: where this project stands, measured from the code and never from memory.
 * The first command of everybody who continues the work of somebody else. Needs no `npm ci`: node tools/status.mjs
 *   --details    names everything that is missing
 *   --offline    does not ask GitHub whether there is news
 *   --write      renews the table in docs/MASTER_PLAN.md
 *   --json       the same for programs
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { journal } from './journal.mjs';
import { between, measure } from './measure.mjs';
import { isStarted } from './started.mjs';
import { begun, clashes, free, halfway, inOrder, readTasks, SILENT_HOURS, silentFor } from './tasks.mjs';
import { unfinished } from './unfinished.mjs';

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

function print({ rows, tasks, pages, tree, pieces }, details) {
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
  // a file that exists only proves a beginning: a part is finished when its task is
  const promised = new Map(
    tasks.filter((t) => t.status !== 'done').flatMap((t) => (t.parts ?? []).map((part) => [part, t.id])),
  );
  for (const r of rows) {
    line(r.id, `${String(r.there).padStart(3)} of ${String(r.planned).padEnd(4)} ${r.name}`);
    const half = r.plan.filter((x) => !r.missing.includes(x) && promised.has(`${r.id}/${x}`));
    if (half.length)
      line('', `    begun, not finished: ${half.map((x) => `${x} (${promised.get(`${r.id}/${x}`)})`).join(', ')}`);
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
  for (const piece of pieces) {
    line('half', `${piece.changes.join(', ')}: saved in the middle of a sentence, does not pass the type check yet`);
    line('', piece.takeOver);
  }
  const halves = halfway(tasks);
  for (const t of halves) line('begun', `${t.id} ${t.title} · ${t.tier} · ${t.size} · nobody works on it`);
  if (halves.length)
    line('', 'Finish one of these before you begin another: its very next step stands under "Where it stands"');
  const last = pages.find((page) => page.next);
  const open = inOrder(tasks, last?.next).filter((t) => t.tier !== 'human' && free(t, tasks));
  // what somebody else is changing right now is free, but not now
  for (const t of open.filter((t) => !begun(t) && !clashes(t, tasks).length).slice(0, 5))
    line('next', `${t.id} ${t.title} · ${t.tier} · ${t.size}`);
  const people = tasks.filter((t) => t.tier === 'human' && t.status !== 'done').length;
  line('', `${plural(open.length, 'free task')}, ${people} for people: npm run tasks`);

  console.log('');
  for (const page of pages.slice(0, 3)) line('journal', `${page.file} · ${page.title}`);
  if (last) console.log(`\nWhat comes next, says ${last.file}:\n${last.next}`);
}

if (isStarted(import.meta.url)) {
  const has = (name) => process.argv.includes(name);
  const state = {
    rows: measure(),
    tasks: readTasks(),
    pages: journal(),
    tree: branch(has('--offline')),
    pieces: unfinished(ROOT),
  };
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
