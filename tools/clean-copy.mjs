/**
 * A second folder of this repository, where exactly what would be pushed can be type-checked
 * while everybody goes on working in the first one.
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { gitIn } from './git.mjs';

/** Links to the installed packages. Our own packages have to be the ones of the copy. */
function linkPackages(root, copy) {
  const home = realpathSync(root);
  const link = (place) => {
    const to = join(copy, place);
    if (existsSync(to) || !existsSync(join(root, place))) return;
    const real = realpathSync(join(root, place));
    const inside = relative(home, real);
    const ours = !inside.startsWith('..') && !inside.includes('node_modules');
    mkdirSync(dirname(to), { recursive: true });
    symlinkSync(ours ? join(copy, inside) : real, to, 'junction');
  };
  const inside = (folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)) : []);
  for (const name of inside('node_modules')) {
    if (!name.startsWith('@')) link(`node_modules/${name}`);
    else for (const scoped of inside(`node_modules/${name}`)) link(`node_modules/${name}/${scoped}`);
  }
  for (const parent of ['apps', 'packages'])
    for (const name of inside(parent))
      if (existsSync(join(root, parent, name, 'node_modules'))) link(`${parent}/${name}/node_modules`);
}

/** Opens the copy, or the one of last time. `show` puts one commit into it and returns its folder. */
export function cleanCopy(root) {
  const git = gitIn(root);
  const folder = join(tmpdir(), `clean-copy-${createHash('sha256').update(root).digest('hex').slice(0, 12)}`);
  if (!existsSync(join(folder, '.git'))) {
    rmSync(folder, { recursive: true, force: true });
    git('worktree', 'prune');
    git('worktree', 'add', '--quiet', '--detach', folder, 'HEAD');
  }
  const there = gitIn(folder);
  return {
    folder,
    git: there,
    show(commit) {
      there('checkout', '--quiet', '--detach', '--force', commit);
      there('clean', '-fdq', '-e', 'node_modules');
      linkPackages(root, folder);
      // written by commands and not in git, but the compiler needs them
      const generated = git('ls-files', '-z', '-oi', '--exclude-standard', '--', 'apps/*/src/*', 'packages/*/src/*');
      for (const file of generated.split('\0').filter(Boolean)) cpSync(join(root, file), join(folder, file));
      return folder;
    },
  };
}
