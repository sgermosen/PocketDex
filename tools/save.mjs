/**
 * Saves unfinished work on GitHub, so that nothing is lost when somebody is cut off: npm run save
 *   --every 5            again and again every five minutes, for example while several agents work in the same folder
 *   --notes <folder>     the text of its *.md files goes into the message of the commit; the files are removed afterwards. May be given several times
 *   --trailer "A: b"     a line at the end of the message, may be given several times
 * Only the branch for everybody is used. Its source files are type-checked before, in a clean copy of exactly what is pushed.
 * A change with an error goes into a patch in tasks/unfinished instead, together with the changes that belong to it. So nobody has to
 * wait for somebody who is in the middle of a sentence, and even half a sentence is safe.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { alone } from './alone.mjs';
import { catchUp } from './catch-up.mjs';
import { cleanCopy } from './clean-copy.mjs';
import { gitIn } from './git.mjs';
import { isNamed, readTasks, tasksOf } from './tasks.mjs';
import { broken, toLeaveOut } from './type-errors.mjs';
import { ownPatch, writePatch } from './unfinished.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
/** Pictures, models and archives are made by commands and do not belong into git, except a file that a task names: the list of all towns. */
const LARGE = 600_000;
/** Seconds between the attempts when somebody else was quicker or the network is away for a moment. */
const PATIENCE = [2, 4, 8, 16, 32];

const names = (output) => output.split('\0').filter(Boolean);
/** Only these can break the types of somebody else. Documents and tasks are saved at once, even before `npm ci`. */
const isCode = (file) => /\.([cm]?[jt]sx?|json)$/.test(file);

/** Names the tasks whose files were changed, so that `git log -- <file>` tells why. */
export function subject(files, tasks) {
  const ids = tasksOf(files, tasks);
  if (ids.length) return `Work in progress: ${ids.join(', ')}`;
  const places = [...new Set(files.map((file) => file.split('/').slice(0, 2).join('/')))];
  return `Work in progress in ${places.slice(0, 3).join(', ')}${places.length > 3 ? ' and more' : ''}`;
}

/** Where our own packages are: { '@game/core': 'packages/core', … } */
function ownPackages(root) {
  const { workspaces = [] } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const folders = workspaces.flatMap((pattern) => {
    const parent = pattern.replace('/*', '');
    return existsSync(join(root, parent)) ? readdirSync(join(root, parent)).map((name) => `${parent}/${name}`) : [];
  });
  const named = folders.filter((folder) => existsSync(join(root, folder, 'package.json')));
  return Object.fromEntries(
    named.map((folder) => [JSON.parse(readFileSync(join(root, folder, 'package.json'), 'utf8')).name, folder]),
  );
}

const run = (tool, folder, ...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [`tools/${tool}`, ...args], {
    cwd: folder,
    encoding: 'utf8',
  });
  return { ok: status === 0, output: `${stdout}${stderr}`.trim() };
};

/** Brings a commit to GitHub, together with what others have pushed in the meantime. The working folder is not touched. */
async function publish(copy, commit, branch, patience) {
  copy.show(commit);
  let refused = '';
  for (const seconds of [0, ...patience]) {
    await sleep(seconds * 1000);
    try {
      copy.git('fetch', '--quiet', 'origin', branch);
    } catch (problem) {
      refused = problem.stderr;
      continue;
    }
    try {
      copy.git('merge', '--quiet', '--no-edit', 'FETCH_HEAD');
    } catch (problem) {
      const both = names(copy.git('diff', '-z', '--name-only', '--diff-filter=U'));
      copy.git('reset', '--quiet', '--hard', commit);
      const what = both.length ? `Somebody else has changed the same lines in ${both.join(', ')}` : problem.stderr;
      throw new Error(`Committed here, but not on GitHub. ${what}. Put both together: git pull --no-rebase`);
    }
    try {
      copy.git('push', '--quiet', 'origin', `HEAD:refs/heads/${branch}`);
      return copy.git('rev-parse', 'HEAD');
    } catch (problem) {
      refused = problem.stderr;
    }
  }
  throw new Error(`Committed here, but not on GitHub. The next save tries again. ${refused.trim()}`);
}

/** Saves once and says what is on GitHub now. */
export const save = ({ root = ROOT, ...how } = {}) => alone(root, () => saveNow({ root, ...how }));

async function saveNow({ root, notes = [], trailers = [], patience = PATIENCE }) {
  const git = gitIn(root);
  const { branch } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).config;
  const here = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (here !== branch) throw new Error(`You are on "${here}". Everybody works on "${branch}": git switch ${branch}`);
  const head = git('rev-parse', 'HEAD');
  const before = git('rev-parse', `${head}^{tree}`);
  const copy = cleanCopy(root);

  rmSync(join(root, ownPatch(root)), { force: true });
  const tasks = readTasks(join(root, 'tasks'));
  const large = names(git('ls-files', '-z', '--others', '--exclude-standard')).filter(
    (file) => statSync(join(root, file)).size > LARGE && !isNamed(file, tasks),
  );
  // an index of its own: nobody loses what they have prepared for a commit by hand
  const aside = gitIn(root, { GIT_INDEX_FILE: join(git('rev-parse', '--absolute-git-dir'), 'save-index') });
  aside('read-tree', '--reset', head);
  aside('add', '--all', '--', '.', ...large.map((file) => `:(exclude,literal)${file}`));
  const everything = aside('write-tree');
  const changed = (tree) => names(git('diff', '-z', '--name-only', '--no-renames', before, tree));

  let saved = everything;
  let brokenBefore = '';
  for (let code = changed(saved).filter(isCode); code.length; code = changed(saved).filter(isCode)) {
    const { ok, output } = run('typecheck.mjs', copy.show(git('commit-tree', saved, '-p', head, '-m', 'only a try')));
    if (ok) break;
    const read = (file) => (existsSync(join(copy.folder, file)) ? readFileSync(join(copy.folder, file), 'utf8') : '');
    const wait = toLeaveOut(broken(output), code, read, ownPackages(root));
    if (!wait.length && !run('typecheck.mjs', copy.show(head)).ok) {
      // leaving out more does not help, the branch had this error before
      brokenBefore = output;
      saved = everything;
      break;
    }
    aside('reset', '--quiet', head, '--', ...(wait.length ? wait : code).map((file) => `:(literal)${file}`));
    saved = aside('write-tree');
  }

  const patch = writePatch(root, saved, everything);
  const unfinished = patch ? names(git('diff', '-z', '--name-only', '--no-renames', saved, everything)) : [];
  if (patch) {
    aside('read-tree', '--reset', saved);
    aside('add', '--', patch);
    saved = aside('write-tree');
  }

  const files = changed(saved);
  let commit = head;
  const pages = [notes].flat().flatMap((folder) => {
    const files = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.md')) : [];
    return files.map((name) => join(folder, name));
  });
  const said = pages.map((page) => readFileSync(page, 'utf8').trim());
  // a wish for a machine of GitHub (look.mjs) travels alone when everything else is there already
  if (files.length || said.some((text) => text.startsWith('Look '))) {
    const message = [files.length && subject([...files, ...unfinished], tasks), ...said, trailers.join('\n')];
    commit = git('commit-tree', saved, '-p', head, ...message.filter(Boolean).flatMap((part) => ['-m', part]));
    git('update-ref', '-m', 'save', `refs/heads/${branch}`, commit, head);
    git('reset', '--quiet');
    for (const page of pages) rmSync(page);
  }

  const result = { commit: null, files, unfinished, patch, large, brokenBefore, news: 0, warnings: [] };
  /** Whoever changes nothing for a while, and only reads or waits, needs the work of the others as well. */
  const takeOver = (to) => {
    try {
      const both = catchUp(root, commit, to);
      if (both.length)
        result.warnings.push(
          `Others have changed the same lines in files that are open here: ${both.join(', ')}. When yours are finished: git pull --no-rebase`,
        );
      else result.news = Number(git('rev-list', '--count', '--no-merges', `${commit}..${to}`));
    } catch (problem) {
      result.warnings.push(`This folder did not get what others have pushed: ${problem.stderr || problem.message}`);
    }
  };
  const known = () => {
    try {
      git('merge-base', '--is-ancestor', commit, `origin/${branch}`);
      return true;
    } catch {
      return false;
    }
  };
  if (known()) {
    try {
      git('fetch', '--quiet', 'origin', branch);
    } catch {
      // without network nothing is lost: the next save asks again
      return result;
    }
    if (!known()) throw new Error(`Somebody has rewritten the history of ${branch} on GitHub. Ask before you go on.`);
    const newest = git('rev-parse', `origin/${branch}`);
    if (newest !== commit) takeOver(newest);
    return result;
  }
  const published = await publish(copy, commit, branch, patience);
  if (published !== commit) {
    const { ok, output } = run('typecheck.mjs', copy.folder);
    if (!ok) result.warnings.push(`Together with what others have pushed there are type errors:\n${output}`);
    takeOver(published);
  }
  const backlog = run('tasks.mjs', copy.folder, 'check');
  if (!backlog.ok) result.warnings.push(`The backlog has mistakes that stop everybody:\n${backlog.output}`);
  return { ...result, commit: git('rev-parse', '--short', published) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const all = (name) => args.flatMap((arg, i) => (arg === name && args[i + 1] ? [args[i + 1]] : []));
  const [minutes] = all('--every').map(Number);
  const once = async () => {
    const time = new Date().toISOString().slice(11, 16);
    try {
      const done = await save({ notes: all('--notes'), trailers: all('--trailer') });
      if (done.commit) console.log(`${time} ${done.commit} is on GitHub, ${done.files.length} files`);
      else console.log(`${time} no news${done.news ? ' from here, and what the others have pushed came in' : ''}`);
      if (done.patch) console.log(`      with type errors, so only in ${done.patch}: ${done.unfinished.join(', ')}`);
      if (done.large.length) console.log(`      too large, only here: ${done.large.join(', ')}`);
      if (done.brokenBefore) console.log(`      The branch had type errors before:\n${done.brokenBefore}`);
      for (const warning of done.warnings) console.log(`      ${warning}`);
      return true;
    } catch (problem) {
      console.error(`${time} NOT SAVED. ${problem.stderr || problem.message}`);
      return false;
    }
  };
  if (!minutes) process.exitCode = (await once()) ? 0 : 1;
  else
    for (;;) {
      await once();
      await sleep(minutes * 60_000);
    }
}
