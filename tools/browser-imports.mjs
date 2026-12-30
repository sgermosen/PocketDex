/**
 * The browser tests are modules, the files of the app are not, because Metro packs them. Newer versions of Node refuse the way from one of those
 * back into `packages/`, and then not one browser test starts, not only the one with this import. So a test takes rules from `@game/core`, and from
 * the app only files that stay among themselves.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const VALUES = /^import (?!type\b)[^;]*? from '([^']+)'/gm;
/** `line`: where the sentence begins. */
const importsOf = (file) => {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(VALUES)].map((match) => ({
    from: match[1],
    line: source.slice(0, match.index).split('\n').length,
  }));
};

/** Everything that a file brings along, through as many files of the app as it takes: packages by their name. */
function packagesOf(file, seen = new Set()) {
  if (seen.has(file) || !existsSync(file)) return [];
  seen.add(file);
  return importsOf(file).flatMap(({ from }) =>
    from.startsWith('.') ? packagesOf(join(dirname(file), from), seen) : [from],
  );
}

/** How many files the tests take from the app, and which of them must not be taken. In the words of the compiler, so that tools/save.mjs keeps such a file back. */
export function readBrowserTests(root) {
  const tests = readdirSync(join(root, 'e2e'), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !name.includes('zz-') && !name.includes('node_modules'))
    .map((name) => join(root, 'e2e', name));
  const taken = tests.flatMap((test) =>
    importsOf(test)
      .filter(({ from }) => from.includes('apps/mobile/'))
      .map(({ from, line }) => ({ test, line, file: join(dirname(test), from) })),
  );
  const wrong = taken.flatMap(({ test, line, file }) =>
    [...new Set(packagesOf(file))].map(
      (name) =>
        `${relative(root, test)}(${line},1): error: takes ${relative(root, file)}, which leads to ${name}. Not one browser test would start, see tools/browser-imports.mjs`,
    ),
  );
  return { taken: taken.length, wrong };
}
