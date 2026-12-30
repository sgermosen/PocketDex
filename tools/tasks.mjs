/**
 * The backlog in tasks/*.md: the only list of what is left to do, and who does it.
 *   npm run tasks                            open tasks in the order in which they should be done
 *   npm run tasks -- --tier haiku            only what this tier may do (cheaper tiers included)
 *   npm run tasks -- --area content          only one area
 *   npm run tasks -- next [tier]             the next free task with its full text: first what "Next" in the newest page of the journal
 *                                            names, then what somebody has begun and left, then phase and number
 *   npm run tasks -- show T-012              one task
 *   npm run tasks -- take T-012 --by <page>  it is yours, and GitHub knows it at once, so that nobody else begins it in the same minute;
 *                                            <page> is your page in docs/journal without .md, it is opened when it is missing
 *                                            add --now when the owner of the project says that the other one has stopped,
 *                                            --trailer "A: b" for a line at the end of the message, may be given several times
 *   npm run tasks -- new "Dig the well"      a file for something new to do, with a number that nobody else has. Then write it.
 *                                            --phase 2 --tier sonnet --size M --area app say what kind of work it is
 *   npm run tasks -- leave T-012             you stop before it is finished; "Where it stands" says how far you came
 *   npm run tasks -- done T-012              finished
 *   npm run tasks -- stopped <page>          an account has stopped: all of its tasks are free again, with everything it wrote into them
 *   npm run tasks -- check                   validates every file (used by CI), and warns when two people change the same file
 * take and new write on GitHub by themselves. leave, done and stopped only change files: save at once, others see it on GitHub or not at all.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { alone } from './alone.mjs';
import { catchUp } from './catch-up.mjs';
import { claim, fileAt } from './claim.mjs';
import { gitIn } from './git.mjs';
import { lastWord, PAGE } from './journal.mjs';
import { measure } from './measure.mjs';
import { isStarted } from './started.mjs';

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
/** Stands in a task that has a number and no text yet. Nobody can begin it. */
const UNWRITTEN = 'Somebody is writing this task right now.';

/** The small subset of YAML that task files use: strings, and lists in one line. A list below its name is read as well. */
export function parse(file, text) {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) return { file, body: text, problems: ['has no front matter'] };
  const task = { file, body: match[2].trim(), problems: [] };
  let key = '';
  for (const line of match[1].split('\n')) {
    const [, part] = /^\s*- +(.+)$/.exec(line) ?? [];
    if (part && key) {
      task[key] = [...(task[key] || []), part.trim()];
      continue;
    }
    const at = line.indexOf(':');
    if (at < 0) continue;
    key = line.slice(0, at).trim();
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

/** The words with which people say that a task was only written, or only reserved. Remarks of others may follow. */
const UNTOUCHED = /^(?:$|Just started\.$|Not begun\b|Nobody has begun\b)/;
/** Somebody has worked on it and had to stop: the text under "Where it stands" says how far it is. */
export function begun(task) {
  const [, text = ''] = task.body.split(STANDS);
  return task.status !== 'done' && !UNTOUCHED.test(text.trim());
}
/** In the middle of the work, and nobody is there. To finish one of these is worth more than to begin another one. */
export const halfway = (tasks) => tasks.filter((t) => t.status === 'open' && t.tier !== 'human' && begun(t));

/**
 * Whoever had it before was allowed to begin, so only a task that nobody has begun waits for others.
 * Somebody (`by`) who has the task that it waits for may reserve it: otherwise somebody else begins it while they are on the way there.
 */
export const waitsFor = (task, tasks, by) => {
  if (task.status === 'taken' || begun(task)) return [];
  const isOpen = (needed) => needed?.status !== 'done' && !(by && needed?.status === 'taken' && needed.by === by);
  return (task.needs ?? []).filter((id) => isOpen(tasks.find((t) => t.id === id)));
};
export const free = (task, tasks) =>
  task.status === 'open' && !waitsFor(task, tasks).length && !task.body.includes(UNWRITTEN);

const plain = (file) => file.replace(/ \(new\)$/, '');
/** Everybody adds a line to such a file, for example to the list of all screens. It belongs to nobody. */
const LIST_OF_MANY = 4;

const covers = (named, file) => {
  const path = plain(named);
  return path.includes('*') ? file.startsWith(path.slice(0, path.indexOf('*'))) : path === file;
};

/** Somebody has written down that exactly this file is wanted. A pattern with a star does not count. */
export const isNamed = (file, tasks) => tasks.some((t) => t.files?.some((f) => plain(f) === file));

/** The tasks in work that these files belong to. Files of many say nothing about who has changed them. */
export function tasksOf(files, tasks) {
  const unfinished = tasks.filter((t) => t.status !== 'done');
  const owners = files.map((file) => unfinished.filter((t) => t.files?.some((f) => covers(f, file))));
  const found = owners.filter((of) => of.length < LIST_OF_MANY).flatMap((of) => of.filter((t) => t.status === 'taken'));
  const written = files.map((file) => tasks.find((t) => `tasks/${t.file}` === file && t.status === 'taken'));
  return [...new Set([...found, ...written].filter(Boolean).map((t) => t.id))].sort();
}

/** Files that both tasks change, without those of many. */
function sharedFiles(one, other, unfinished) {
  const names = (task) => (task.files ?? []).map(plain);
  const ofMany = (file) => unfinished.filter((t) => names(t).includes(file)).length >= LIST_OF_MANY;
  return names(one).filter((file) => names(other).includes(file) && !ofMany(file));
}

/** Tasks in the hands of somebody else that change the same files. Doing both at the same time means to undo each other's work. */
export function clashes(task, tasks) {
  const unfinished = tasks.filter((t) => t.status !== 'done');
  return unfinished
    .filter((t) => t.id !== task.id && t.status === 'taken' && sharedFiles(task, t, unfinished).length)
    .map((t) => t.id);
}

/** Two people have the same file in their hands, or a new task was forgotten. That stops nobody, but somebody has to know it. */
export function warnings(tasks) {
  const unfinished = tasks.filter((t) => t.status !== 'done');
  const taken = unfinished.filter((t) => t.status === 'taken');
  const unwritten = unfinished.filter((t) => t.body?.includes(UNWRITTEN));
  const twice = taken.flatMap((one, i) =>
    taken.slice(i + 1).flatMap((other) => {
      const files = one.by === other.by ? [] : sharedFiles(one, other, unfinished);
      return files.length
        ? [`Careful: ${one.id} (${one.by}) and ${other.id} (${other.by}) both change ${files.join(', ')}`]
        : [];
    }),
  );
  return [...twice, ...unwritten.map((t) => `Careful: ${t.id} has a number and no text yet, so nobody can begin it`)];
}

/** What to do first: the tasks that the last one has named, in that order, then half-finished ones, then phase and number. */
export function inOrder(tasks, words = '') {
  const named = [...new Set(words.match(/T-\d+/g) ?? [])];
  const rank = (t) => {
    const at = named.indexOf(t.id);
    return at >= 0 ? at : named.length + (begun(t) ? 0 : 1);
  };
  return [...tasks].sort((a, b) => rank(a) - rank(b));
}

/** Whoever works pushes at least once an hour. After this many silent hours somebody was cut off, and the task is free again. */
export const SILENT_HOURS = 2;
export const mayBeTakenOver = (task, now = Date.now()) => silentFor(task, now).hours >= SILENT_HOURS;

/** Files that no other task names: a change in one of them can only come from this task. */
const ownFiles = (task, tasks) =>
  (task.files ?? [])
    .filter((file) => !tasks.some((other) => other.id !== task.id && other.files?.includes(file)))
    .map(plain);

/** Time since somebody last pushed something about this task: the task itself, the page of its owner, or a file that belongs to it alone. */
export function silentFor(task, now = Date.now(), tasks = readTasks()) {
  let last = Date.parse(`${String(task.since).replace(' ', 'T')}:00Z`) || 0;
  const signs = [`tasks/${task.file}`, ...(task.by ? [`docs/journal/${task.by}.md`] : []), ...ownFiles(task, tasks)];
  try {
    // on every branch that this folder knows: news that nobody has pulled yet is a sign of life too
    last = Math.max(last, Number(gitIn(root)('log', '-1', '--all', '--format=%ct', '--', ...signs)) * 1000);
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

/** Somebody else has it, and still works on it. */
const refusal = (task, by) =>
  task.status === 'taken' && task.by !== by && !mayBeTakenOver(task)
    ? `${task.id} is taken by ${task.by}, last sign ${silentFor(task).text} ago. After ${SILENT_HOURS} silent hours it is free, ` +
      `or with --now when the owner of the project says that the other one has stopped.`
    : '';

/** The text of a task that begins now. */
export function taken(text, by, now = new Date()) {
  const mine = change(text, { status: 'taken', by, since: now.toISOString().slice(0, 16).replace('T', ' ') });
  return mine.includes(STANDS) ? mine : `${mine.trimEnd()}\n\n${STANDS}\nJust started.\n`;
}

/** Somebody was quicker, or this is not the place for it. */
class Refused extends Error {}

const local = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null);
const localNames = (path) => readdirSync(join(root, path));

/**
 * Two accounts may look at the same list in the same minute. So a word that only one of them can have is written on GitHub first, on top of the
 * newest version, and then this folder gets the same. Without a network it is only written here. Returns whether everybody can see it.
 *   why(read)           a reason against it, as things are at this moment
 *   texts(read, names)  what is written: { path: text }
 *   here(told)          what this folder gets when it cannot simply follow. `told` is what GitHub has got, if it has
 */
async function tell({ message, trailers, why = () => '', texts, here = (told) => told ?? texts(local, localNames) }) {
  const { branch } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).config;
  const git = gitIn(root);
  const place = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (place !== branch)
    throw new Refused(`You are on "${place}". Everybody works on "${branch}": git switch ${branch}`);
  const ask = (read, names) => {
    const reason = why(read);
    if (reason) throw new Refused(reason);
    return texts(read, names);
  };
  let told;
  let isTold = false;
  await alone(root, () => {
    try {
      const newest = claim(
        root,
        branch,
        () => [message(), trailers.join('\n')].filter(Boolean),
        (read, names) => {
          told = ask(read, names);
          return told;
        },
      );
      isTold = true;
      // with commits that nobody else has yet, the next save puts both together
      const isBehind = git('rev-list', '--count', `${newest}..HEAD`) === '0';
      if (isBehind && !catchUp(root, git('rev-parse', 'HEAD'), newest).length) return;
    } catch (problem) {
      if (problem instanceof Refused) throw problem;
      if (!isTold) {
        console.log(
          `GitHub did not answer: perhaps somebody else has the same already. ${problem.stderr ?? problem.message}`,
        );
        ask(local, localNames);
      }
    }
    for (const [path, text] of Object.entries(here(isTold ? told : undefined))) writeFileSync(join(root, path), text);
  });
  return isTold;
}

async function take(task, by, { now, trailers }) {
  const file = `tasks/${task.file}`;
  const page = `docs/journal/${by}.md`;
  const isNew = local(page) === null;
  const firstPage = local(page) ?? local('docs/journal/TEMPLATE.md');
  // somebody has said here that the other one has stopped, and GitHub does not know it yet
  const before = parse(task.file, fileAt(root, 'HEAD', file) ?? '');
  const isFreed = (there) => task.status === 'open' && before.status === 'taken' && before.by === there.by;
  const texts = (read) => ({
    [file]: taken(read(file) ?? local(file), by),
    ...(read(page) === null ? { [page]: firstPage } : {}),
  });
  const isTold = await tell({
    message: () => `${task.id}: ${by} begins`,
    trailers,
    why: (read) => {
      const there = parse(task.file, read(file) ?? local(file));
      if (isNew && read(page) !== null)
        return `${page} is on GitHub already: take the next letter, or git pull --no-rebase when it is your own.`;
      if (there.status === 'done' && task.status !== 'done')
        return `Somebody has just finished ${task.id}: git pull --no-rebase.`;
      return now || isFreed(there) ? '' : refusal(there, by);
    },
    texts,
    // what somebody has written into the task here is newer than what GitHub knows
    here: () => texts(local),
  });
  if (isNew) console.log(`${page} is your page now: write its first line.`);
  return isTold;
}

const newTask = (id, title, { phase = '2', tier = 'sonnet', size = 'M', area = 'app' }) => `---
id: ${id}
title: ${title}
phase: ${phase}
tier: ${tier}
size: ${size}
area: ${area}
status: open
needs: []
files: []
verify: npm run check
parts: []
---

## Goal
${UNWRITTEN}

## Steps
1. Concrete steps with file names.

## Done when
- [ ] Things that can be checked.
`;

/** A new file with a number that nobody else has, also when two accounts ask in the same second. */
async function create(title, values, trailers) {
  const words =
    title
      .normalize('NFKD')
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? [];
  const mine = readdirSync(folder);
  let id = '';
  let file = '';
  const isTold = await tell({
    message: () => `${id}: ${title}`,
    trailers,
    texts: (_, names) => {
      const used = [...names('tasks'), ...mine].map((name) => Number(/^T-(\d+)/.exec(name)?.[1] ?? 0));
      id = `T-${String(Math.max(...used) + 1).padStart(3, '0')}`;
      file = `tasks/${[id, ...words.slice(0, 9)].join('-')}.md`;
      return { [file]: newTask(id, title, values) };
    },
  });
  return { id, file, isTold };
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
    // whoever has the task in work moves and deletes files, and that must not stop everybody else
    if (t.status === 'open') {
      for (const f of t.files ?? []) {
        const path = plain(f);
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
    `\n${t.id} · ${t.title}\nphase ${t.phase} · tier ${t.tier} · size ${t.size} · ${t.area}${who}\nneeds: ${(t.needs ?? []).join(', ') || 'nothing'}\nparts: ${(t.parts ?? []).join(', ') || 'none'}\nfiles: ${(t.files ?? []).join(', ')}\nverify: ${t.verify}\n\n${t.body}\n`,
  );
}

async function main(args) {
  const tasks = readTasks();
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const fail = (message) => {
    console.error(message);
    process.exit(1);
  };
  const trailers = args.filter((_, i) => args[i - 1] === '--trailer');
  const [command, id] = args;

  if (command === 'new') {
    if (!id || id.startsWith('-'))
      fail('What is there to do? A short sentence with a verb: npm run tasks -- new "Dig the well"');
    const values = Object.fromEntries(
      ['phase', 'tier', 'size', 'area'].flatMap((name) => (option(`--${name}`) ? [[name, option(`--${name}`)]] : [])),
    );
    const wrong = problems([parse('T-000-new.md', newTask('T-000', id, values))]);
    if (wrong.length) fail(wrong.join('\n'));
    const made = await create(id, values, trailers);
    return console.log(`${made.id} is yours to write: ${made.file}${made.isTold ? '' : '\nThen: npm run save'}`);
  }
  if (command === 'check') {
    for (const warning of warnings(tasks)) console.log(warning);
    const found = [...problems(tasks), ...gaps(tasks)];
    for (const p of found) console.log(p);
    console.log(`${tasks.length} tasks, ${found.length} problems`);
    process.exit(found.length ? 1 : 0);
  }
  if (command === 'next') {
    const task = inOrder(tasks, lastWord()?.next).find(
      (t) => free(t, tasks) && !clashes(t, tasks).length && (id ? t.tier === id : t.tier !== 'human'),
    );
    return task ? show(task) : console.log(`No free task${id ? ` for "${id}"` : ''}.`);
  }
  if (command === 'stopped') {
    const theirs = tasks.filter((t) => t.status === 'taken' && t.by === id);
    if (!theirs.length) fail(`No task is taken by "${id ?? ''}".`);
    for (const t of theirs) {
      const file = join(folder, t.file);
      writeFileSync(file, change(readFileSync(file, 'utf8'), { status: 'open', by: undefined, since: undefined }));
      console.log(`${t.id} is free again · ${t.title}${begun(t) ? '' : ' · nobody has begun it, says its page'}`);
    }
    console.log('Now: npm run save');
    return;
  }
  if (['show', 'take', 'leave', 'done'].includes(command)) {
    const task = tasks.find((t) => t.id === id) ?? fail(`There is no task ${id}.`);
    if (command === 'show') return show(task);
    if (command === 'take') {
      const by = option('--by');
      if (!PAGE.test(by ?? '')) fail('Say who you are: --by 2026-12-29-a, the name of your page in docs/journal.');
      const waits = waitsFor(task, tasks, by);
      if (waits.length) fail(`${id} waits for ${waits.join(', ')}.`);
      const isTold = await take(task, by, { now: args.includes('--now'), trailers });
      const newest = readTasks();
      const others = clashes(
        newest.find((t) => t.id === id),
        newest,
      );
      if (others.length) console.log(`Careful: ${others.join(', ')} is in work and changes some of the same files.`);
      return console.log(
        isTold ? `${id} is yours, and everybody can see it.` : `${id}: take. Before you begin: npm run save`,
      );
    }
    if (command === 'done') {
      const after = tasks.map((t) => (t.id === id ? { ...t, status: 'done' } : t));
      const early = gaps(after).filter((p) => p.startsWith(`${task.file}: is done, but`));
      if (early.length) fail(early.join('\n').replaceAll('is done, but', 'is not done,'));
      const empty = task.body.match(/^- \[ \] .*$/gm) ?? [];
      if (empty.length) console.log(`Not ticked. Say why under "Where it stands":\n${empty.join('\n')}\n`);
    }
    if (command === 'leave' && !begun(task))
      console.log(
        `Its page says that nobody has begun. Have you done something? Write it under "Where it stands" first.\n`,
      );
    const file = join(folder, task.file);
    const status = command === 'done' ? 'done' : 'open';
    writeFileSync(file, change(readFileSync(file, 'utf8'), { status, by: undefined, since: undefined }));
    return console.log(`${id}: ${command}. Now: npm run save`);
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
      const others = clashes(t, tasks);
      const note =
        t.status === 'taken'
          ? ` (${t.by})`
          : waits.length
            ? ` (waits for ${waits.join(', ')})`
            : `${begun(t) ? ' (begun)' : ''}${others.length ? ` (shares files with ${others.join(', ')})` : ''}`;
      console.log(`  ${t.id}  ${t.tier.padEnd(6)} ${t.size}  ${t.area.padEnd(11)}  ${t.title}${note}`);
    }
  }
  const done = tasks.filter((t) => t.status === 'done').length;
  console.log(`\n${tasks.length - done} open, ${done} done. Details: npm run tasks -- show <id>`);
}

if (isStarted(import.meta.url))
  await main(process.argv.slice(2)).catch((problem) => {
    if (!(problem instanceof Refused)) throw problem;
    console.error(problem.message);
    process.exitCode = 1;
  });
