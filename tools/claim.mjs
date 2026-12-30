/**
 * Writes a word on the shared branch at once: "this task is mine", "this number is used". Alone, without anything else that is open in this
 * folder. Of two pushes that begin at the same commit git takes only one, and the other one looks again: so two accounts never get the same.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { gitIn } from './git.mjs';

/** So often somebody else may be quicker with something, before we give up. */
const TRIES = 8;
const MISSED = /rejected|non-fast-forward|fetch first|cannot lock ref/i;

/** The file as this commit has it, or null. Not gitIn: that one cuts off the last line break. */
export function fileAt(root, commit, path) {
  try {
    return execFileSync('git', ['cat-file', 'blob', `${commit}:${path}`], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 1e9,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

/** A commit on top of `parent` that changes only these files. Neither the folder nor what is prepared for a commit by hand is touched. */
function commitOn(root, parent, files, message) {
  const git = gitIn(root);
  const aside = gitIn(root, { GIT_INDEX_FILE: join(git('rev-parse', '--absolute-git-dir'), 'claim-index') });
  aside('read-tree', '--reset', parent);
  for (const [path, text] of Object.entries(files)) {
    const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: root, input: text, encoding: 'utf8' });
    aside('update-index', '--add', '--cacheinfo', `100644,${blob.trim()},${path}`);
  }
  return git('commit-tree', aside('write-tree'), '-p', parent, ...message.flatMap((part) => ['-m', part]));
}

/**
 * decide(read, names) looks at the branch as it is now, at the text of a file and at the names in a folder, and returns the new texts:
 * { 'tasks/T-001-dig.md': '…' }. It is asked again whenever somebody else was quicker with anything, and throws when there is nothing to be had
 * any more. `message` is asked after that. Returns the commit that is on GitHub now.
 */
export function claim(root, branch, message, decide) {
  const git = gitIn(root, {}, 30_000);
  for (let i = 0; i < TRIES; i++) {
    git('fetch', '--quiet', 'origin', branch);
    const there = git('rev-parse', `origin/${branch}`);
    const files = decide(
      (path) => fileAt(root, there, path),
      (folder) => git('ls-tree', '--name-only', `${there}:${folder}`).split('\n'),
    );
    const commit = commitOn(root, there, files, message());
    try {
      git('push', '--quiet', 'origin', `${commit}:refs/heads/${branch}`);
      return commit;
    } catch (problem) {
      if (!MISSED.test(problem.stderr)) throw problem;
    }
  }
  throw new Error('Others are pushing all the time. Once more, please.');
}
