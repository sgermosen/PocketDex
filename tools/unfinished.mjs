/**
 * Code that is half a sentence would stop everybody else, so it does not go into the source files on GitHub. It must not be lost either
 * when its author is cut off. That is why `npm run save` puts it into a patch: one file per working folder in tasks/unfinished.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gitIn } from './git.mjs';

const FOLDER = 'tasks/unfinished';

/** The patch of this working folder. The name is made up once and stays here, so that a second account never writes into the same file. */
export function ownPatch(root) {
  const note = join(gitIn(root)('rev-parse', '--absolute-git-dir'), 'unfinished-name');
  if (!existsSync(note)) writeFileSync(note, randomBytes(3).toString('hex'));
  return `${FOLDER}/${readFileSync(note, 'utf8').trim()}.patch`;
}

const takeOver = (file) => `git apply --3way ${file} && rm ${file}`;

/** Writes the difference between what can be pushed and what is really there. Two equal trees leave no file. */
export function writePatch(root, saved, everything) {
  const git = gitIn(root);
  const file = ownPatch(root);
  const path = join(root, file);
  rmSync(path, { force: true });
  if (saved === everything) return null;
  mkdirSync(join(root, FOLDER), { recursive: true });
  git('diff', '--binary', '--full-index', '--no-renames', `--output=${path}`, saved, everything);
  const patch = readFileSync(path);
  writeFileSync(
    path,
    `Somebody was in the middle of this when it was saved: it did not pass the type check yet.\nTo go on with it: ${takeOver(file)}\n\n`,
  );
  writeFileSync(path, patch, { flag: 'a' });
  return file;
}

/** What others have left in the middle of a sentence. */
export function unfinished(root) {
  if (!existsSync(join(root, FOLDER))) return [];
  const own = ownPatch(root);
  return readdirSync(join(root, FOLDER))
    .filter((name) => name.endsWith('.patch'))
    .map((name) => `${FOLDER}/${name}`)
    .filter((file) => file !== own)
    .map((file) => {
      const changes = readFileSync(join(root, file), 'utf8').matchAll(/^diff --git a\/(.+?) b\//gm);
      return { file, changes: [...changes].map((match) => match[1]), takeOver: takeOver(file) };
    });
}
