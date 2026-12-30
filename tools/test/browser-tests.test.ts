import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const VALUES = /^import (?!type\b)[^;]*? from '([^']+)'/gm;
const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(VALUES)].map((match) => match[1] ?? '');

/** Everything that a file brings along, through as many files of the app as it takes: packages by their name. */
function packagesOf(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  return importsOf(file).flatMap((path) =>
    path.startsWith('.') ? packagesOf(join(dirname(file), path), seen) : [path],
  );
}

/**
 * The browser tests are modules, the files of the app are not, because Metro packs them. Newer versions of Node refuse the way from one of those
 * back into `packages/`, and then not one browser test starts. So a test takes rules from `@game/core`, and from the app only files that stay
 * among themselves.
 */
it('takes nothing from the app that leads back into a package', () => {
  const tests = readdirSync(join(root, 'e2e'), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !name.includes('zz-') && !name.includes('node_modules'))
    .map((name) => join(root, 'e2e', name));
  const taken = tests.flatMap((file) =>
    importsOf(file)
      .filter((path) => path.includes('apps/mobile/'))
      .map((path) => ({ by: relative(root, file), file: join(dirname(file), path) })),
  );
  expect(taken.length).toBeGreaterThan(0);
  const wrong = taken.flatMap(({ by, file }) =>
    packagesOf(file).map((name) => `${by} takes ${relative(root, file)}, which leads to ${name}`),
  );
  expect(wrong).toEqual([]);
});
