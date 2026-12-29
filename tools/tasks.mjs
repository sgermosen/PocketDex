/**
 * The backlog in tasks/*.md: the only list of what is left to do, and who does it.
 *   npm run tasks                            open tasks in the order in which they should be done
 *   npm run tasks -- --tier haiku            only what this tier may do (cheaper tiers included)
 *   npm run tasks -- --area content          only one area
 *   npm run tasks -- next [tier]             the next free task with its full text; without a tier: any that is not for people
 *   npm run tasks -- show T-012              one task
 *   npm run tasks -- take T-012 --by <page>  it is yours; <page> is your page in docs/journal without .md
 *                                            add --now when the owner of the project says that the other one has stopped
 *   npm run tasks -- leave T-012             you stop before it is finished; "Where it stands" says how far you came
 *   npm run tasks -- done T-012              finished
 *   npm run tasks -- check                   validates every file (used by CI)
 * take, leave and done only change the file. Commit and push at once: others see it on GitHub or not at all.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { measure } from './measure.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const folder = join(root, 'tasks');
const TIERS = ['local', 'haiku', 'sonnet', 'opus', 'human'];
const SIZES = ['S', 'M', 'L'];
const AREAS = ['content', 'art', 'sound', 'app', 'server', 'admin', 'tools', 'docs', 'ops', 'translation'];
const STATES = ['open', 'taken', 'done'];
/** The phases of docs/MASTER_PLAN.md, section 7. */
const PHASES = ['1', '2', '3', '4', '5'];
const FIELDS = ['id', 'title', 'phase', 'tier', 'size', 'area', 'status', 'needs', 'files', 'verify'];
const SECTIONS = ['## Goal', '## Steps', '## Done when'];
const STANDS = '## Where it stands';
const PAGE = /^\d{4}-\d\d-\d\d-[a-z]+$/;

/** The small subset of YAML that task files use: strings and one-line lists. */
export function parse(file, text) {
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

/** All tasks, the most urgent first: phase, then number. */
export const readTasks = (from = folder) =>
  readdirSync(from)
    .filter((f) => /^T-\d+.*\.md$/.test(f))
    .map((f) => parse(f, readFileSync(join(from, f), 'utf8')))
    .sort((a, b) => String(a.phase).localeCompare(String(b.phase)) || String(a.id).localeCompare(String(b.id)));

const waitsFor = (task, tasks) => (task.needs ?? []).filter((id) => tasks.find((t) => t.id === id)?.status !== 'done');
export const free = (task, tasks) => task.status === 'open' && !waitsFor(task, tasks).length;

/** Whoever works pushes at least once an hour. After this many silent hours somebody was cut off, and the task is free again. */
export const SILENT_HOURS = 2;
export const mayBeTakenOver = (task, now = Date.now()) => silentFor(task, now).hours >= SILENT_HOURS;

/** Files that no other task names: a change in one of them can only come from this task. */
const ownFiles = (task, tasks) =>
  (task.files ?? [])
    .filter((file) => !tasks.some((other) => other.id !== task.id && other.files?.includes(file)))
    .map((file) => file.replace(/ \(new\)$/, ''));

/** Time since somebody last pushed something about this task: the task itself, the page of its owner, or a file that belongs to it alone. */
export function silentFor(task, now = Date.now(), tasks = readTasks()) {
  let last = Date.parse(`${String(task.since).replace(' ', 'T')}:00Z`) || 0;
  const signs = [`tasks/${task.file}`, ...(task.by ? [`docs/journal/${task.by}.md`] : []), ...ownFiles(task, tasks)];
  try {
    const committed = execFileSync('git', ['log', '-1', '--format=%ct', '--', ...signs], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    last = Math.max(last, Number(committed) * 1000);
  } catch {}
  const hours = Math.max(0, (now - last) / 3_600_000);
  const text =
    hours < 1
      ? `${Math.round(hours * 60)} minutes`
      : hours < 48
        ? `${Math.round(hours)} hours`
        : `${Math.round(hours / 24)} days`;
  return { hours, text };
}

export function problems(tasks, exists = (path) => existsSync(join(root, path))) {
  const found = [];
  for (const t of tasks) {
    const bad = (message) => found.push(`${t.file}: ${message}`);
    for (const p of t.problems) bad(p);
    if (t.problems.length) continue;
    for (const f of FIELDS) if (t[f] === undefined || t[f] === '') bad(`misses "${f}"`);
    if (!PHASES.includes(t.phase)) bad(`unknown phase "${t.phase}"`);
    if (!TIERS.includes(t.tier)) bad(`unknown tier "${t.tier}"`);
    if (!SIZES.includes(t.size)) bad(`unknown size "${t.size}"`);
    if (!AREAS.includes(t.area)) bad(`unknown area "${t.area}"`);
    if (!STATES.includes(t.status)) bad(`unknown status "${t.status}"`);
    if (!t.file.startsWith(`${t.id}-`)) bad('the file name must start with the id');
    if (tasks.filter((o) => o.id === t.id).length > 1)
      bad('id is used twice: the younger task takes the next free number');
    for (const n of t.needs ?? []) if (!tasks.some((o) => o.id === n)) bad(`needs unknown task ${n}`);
    for (const s of SECTIONS) if (!t.body.includes(s)) bad(`misses the section "${s}"`);
    if (t.tier === 'local' && t.size !== 'S') bad('tasks for local models must be size S');
    if (t.status === 'taken') {
      if (!PAGE.test(t.by ?? '')) bad('is taken, but "by" does not name a page of docs/journal, such as 2026-12-29-a');
      else if (!exists(`docs/journal/${t.by}.md`)) bad(`is taken by ${t.by}, who has no page in docs/journal`);
      if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t.since ?? ''))
        bad('is taken, but "since" is not a time in UTC, such as 2026-12-29 21:40');
      if (!t.body.includes(STANDS))
        bad(`is taken and needs the section "${STANDS}": nobody else can continue it otherwise`);
    }
    if (t.status !== 'done') {
      for (const f of t.files ?? []) {
        const path = f.replace(/ \(new\)$/, '');
        if (path === f && !path.includes('*') && !exists(path)) bad(`names a file that does not exist: ${f}`);
      }
    }
  }
  return found;
}

/**
 * Compares the backlog with the code: whatever is planned and missing must stand in the `parts` of a task that is not finished,
 * for example `screens/welcome` or `routes/GET /v1/friends`. So nothing can be forgotten when one account stops and another one starts.
 */
export function gaps(tasks, rows = measure()) {
  const found = [];
  const planned = new Set(rows.flatMap((r) => r.plan.map((x) => `${r.id}/${x}`)));
  const missing = new Set(rows.flatMap((r) => r.missing.map((x) => `${r.id}/${x}`)));
  const promised = new Map();
  for (const t of tasks) {
    for (const part of t.parts ?? []) {
      if (!planned.has(part)) found.push(`${t.file}: there is no part "${part}", see npm run status -- --details`);
      else if (t.status !== 'done') promised.set(part, [...(promised.get(part) ?? []), t.id]);
      else if (missing.has(part)) found.push(`${t.file}: is done, but ${part} is missing`);
    }
  }
  for (const [part, ids] of promised)
    if (ids.length > 1) found.push(`${part} is promised by several tasks: ${ids.join(', ')}`);
  for (const part of missing) if (!promised.has(part)) found.push(`${part} is missing, and no task takes care of it`);
  return found;
}

/** The text of a task file with other values at the top. undefined removes a line. */
export function change(text, values) {
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  let lines = head.split('\n');
  for (const [key, value] of Object.entries(values)) {
    const at = lines.findIndex((l) => l.startsWith(`${key}:`));
    if (value === undefined) lines = lines.filter((_, i) => i !== at);
    else if (at >= 0) lines[at] = `${key}: ${value}`;
    else lines.splice(lines.findIndex((l) => l.startsWith('status:')) + 1, 0, `${key}: ${value}`);
  }
  return `---\n${lines.join('\n')}\n---\n${body}`;
}

function show(t) {
  const who =
    t.status === 'taken'
      ? ` · taken by ${t.by}, last sign ${silentFor(t).text} ago`
      : t.status === 'done'
        ? ' · done'
        : '';
  console.log(
    `\n${t.id} · ${t.title}\nphase ${t.phase} · tier ${t.tier} · size ${t.size} · ${t.area}${who}\nfiles: ${(t.files ?? []).join(', ')}\nverify: ${t.verify}\n\n${t.body}\n`,
  );
}

function main(args) {
  const tasks = readTasks();
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const fail = (message) => {
    console.error(message);
    process.exit(1);
  };
  const [command, id] = args;

  if (command === 'check') {
    const found = [...problems(tasks), ...gaps(tasks)];
    for (const p of found) console.log(p);
    console.log(`${tasks.length} tasks, ${found.length} problems`);
    process.exit(found.length ? 1 : 0);
  }
  if (command === 'next') {
    const task = tasks.find((t) => free(t, tasks) && (id ? t.tier === id : t.tier !== 'human'));
    return task ? show(task) : console.log(`No free task${id ? ` for "${id}"` : ''}.`);
  }
  if (['show', 'take', 'leave', 'done'].includes(command)) {
    const task = tasks.find((t) => t.id === id) ?? fail(`There is no task ${id}.`);
    if (command === 'show') return show(task);
    const file = join(folder, task.file);
    let text = readFileSync(file, 'utf8');
    if (command === 'take') {
      const by = option('--by');
      if (!PAGE.test(by ?? '')) fail('Say who you are: --by 2026-12-29-a, the name of your page in docs/journal.');
      const waits = waitsFor(task, tasks);
      if (waits.length) fail(`${id} waits for ${waits.join(', ')}.`);
      if (task.status === 'taken' && task.by !== by && !args.includes('--now') && !mayBeTakenOver(task))
        fail(
          `${id} is taken by ${task.by}, last sign ${silentFor(task).text} ago. After ${SILENT_HOURS} silent hours it is free, ` +
            `or with --now when the owner of the project says that the other one has stopped.`,
        );
      text = change(text, { status: 'taken', by, since: new Date().toISOString().slice(0, 16).replace('T', ' ') });
      if (!text.includes(STANDS)) text = `${text.trimEnd()}\n\n${STANDS}\nJust started.\n`;
    } else text = change(text, { status: command === 'done' ? 'done' : 'open', by: undefined, since: undefined });
    writeFileSync(file, text);
    console.log(`tasks/${task.file} changed. Now: git add -A tasks && git commit -m "${id}: ${command}" && git push`);
    return;
  }

  const highest = option('--tier');
  const area = option('--area');
  const mayDo = (t) =>
    !highest || (t.tier === 'human' ? highest === 'human' : TIERS.indexOf(t.tier) <= TIERS.indexOf(highest));
  for (const phase of PHASES) {
    const rows = tasks.filter(
      (t) => t.phase === phase && t.status !== 'done' && mayDo(t) && (!area || t.area === area),
    );
    if (!rows.length) continue;
    console.log(`\nPHASE ${phase}`);
    for (const t of rows) {
      const waits = waitsFor(t, tasks);
      const note = t.status === 'taken' ? ` (${t.by})` : waits.length ? ` (waits for ${waits.join(', ')})` : '';
      console.log(`  ${t.id}  ${t.tier.padEnd(6)} ${t.size}  ${t.area.padEnd(11)}  ${t.title}${note}`);
    }
  }
  const done = tasks.filter((t) => t.status === 'done').length;
  console.log(`\n${tasks.length - done} open, ${done} done. Details: npm run tasks -- show <id>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
