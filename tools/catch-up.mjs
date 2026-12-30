/**
 * Brings a folder in which somebody is in the middle of a sentence to a newer commit. git refuses that as soon as one file was changed on both
 * sides, and then the folder stays behind until somebody finishes: everybody in it works with old files. Here both changes come together,
 * unless they touch the same lines.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gitIn } from './git.mjs';

/** Returns the files in which both have changed the same lines. When there is one, nothing was touched at all. */
export function catchUp(root, from, to) {
  const git = gitIn(root);
  const names = (...args) =>
    git(...args, '-z')
      .split('\0')
      .filter(Boolean);
  const news = new Set(names('diff', '--name-only', '--no-renames', from, to));
  const open = [
    ...names('diff', '--name-only', '--no-renames', from),
    ...names('ls-files', '--others', '--exclude-standard'),
  ].filter((file) => news.has(file));

  const desk = mkdtempSync(join(tmpdir(), 'catch-up-'));
  try {
    const together = open.map((file) => merge({ root, desk, file, from, to }));
    const stuck = together.filter(({ text }) => text === null).map(({ file }) => file);
    if (stuck.length) return stuck;
    for (const { file, entry, mine, text } of together) {
      // somebody has written into it in this very moment: the next save tries again
      if (!readFileSync(join(root, file)).equals(mine)) return [file];
      // git keeps its hands off a file that is the new one in its list already
      git('update-index', '--add', '--cacheinfo', entry);
      if (!text.equals(mine)) writeFileSync(join(root, file), text);
    }
    git('merge', '--quiet', '--ff-only', to);
    return [];
  } finally {
    rmSync(desk, { recursive: true, force: true });
  }
}

/** text: null = the same lines, or one of both has thrown the file away. */
function merge({ root, desk, file, from, to }) {
  const place = (name) => join(desk, name);
  const at = (commit) => {
    const [line] = gitIn(root)('ls-tree', commit, '--', `:(literal)${file}`).split('\n');
    if (!line) return null;
    const [mode, , blob] = line.split(/\s/);
    const { stdout } = spawnSync('git', ['cat-file', 'blob', blob], { cwd: root, maxBuffer: 1e9 });
    return { entry: `${mode},${blob},${file}`, bytes: stdout };
  };
  const theirs = at(to);
  if (!theirs || !existsSync(join(root, file))) return { file, text: null };
  const mine = readFileSync(join(root, file));
  if (mine.equals(theirs.bytes)) return { file, entry: theirs.entry, mine, text: mine };
  const before = at(from);
  if (!before) return { file, text: null };
  writeFileSync(place('mine'), mine);
  writeFileSync(place('before'), before.bytes);
  writeFileSync(place('theirs'), theirs.bytes);
  const { status, stdout } = spawnSync('git', ['merge-file', '-p', 'mine', 'before', 'theirs'], {
    cwd: desk,
    maxBuffer: 1e9,
  });
  return { file, entry: theirs.entry, mine, text: status === 0 ? stdout : null };
}
