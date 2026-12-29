/** Finds out which changes have to wait when the compiler is not content, so that all others can be pushed. */
import { join } from 'node:path/posix';

/** Files with an error in the output of the compiler. */
export const broken = (output) => [
  ...new Set([...output.matchAll(/^([^\s(][^(\n]*)\(\d+,\d+\): error/gm)].map((match) => match[1])),
];

const importsOf = (source) =>
  [...source.matchAll(/(?:\bfrom|\bimport|\bmock)\s*\(?\s*['"]([^'"\n]+)['"]/g)].map((match) => match[1]);

/**
 * The nearest changed files that this one uses: directly, else through others. A file that somebody has not touched only gets an error
 * because one of these has changed under its feet.
 *   read(file)     its text or undefined
 *   packages       where our own packages are, for example { '@game/core': 'packages/core' }
 */
export function causes(file, changed, read, packages = {}) {
  const seen = new Set([file]);
  let ring = [file];
  while (ring.length) {
    const found = new Set();
    const next = [];
    for (const one of ring) {
      for (const name of importsOf(read(one) ?? '')) {
        const own = Object.keys(packages).find((key) => name === key || name.startsWith(`${key}/`));
        if (own) for (const other of changed.filter((f) => f.startsWith(`${packages[own]}/`))) found.add(other);
        if (!name.startsWith('.')) continue;
        const path = join(one, '..', name);
        if (seen.has(path)) continue;
        seen.add(path);
        next.push(path);
        if (changed.includes(path)) found.add(path);
      }
    }
    if (found.size) return [...found];
    ring = next;
  }
  return [];
}

const workspace = (file) => file.split('/').slice(0, 2).join('/');

/** What has to wait now: the files with an error, or what has caused it, or everything that was changed in that package. */
export function toLeaveOut(errors, changed, read, packages) {
  const found = errors.flatMap((file) => (changed.includes(file) ? [file] : causes(file, changed, read, packages)));
  if (found.length) return [...new Set(found)];
  const places = new Set(errors.map(workspace));
  return changed.filter((file) => places.has(workspace(file)));
}
