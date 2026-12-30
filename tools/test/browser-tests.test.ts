import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const VALUES = /^import (?!type\b)[^;]*? from '([^']+)'/gm;
const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(VALUES)].map((match) => match[1] ?? '');

/**
 * The browser tests are modules, the files of the app are not, because Metro packs them. Newer versions of Node refuse the way from one of those
 * back into `packages/`, and then not one browser test starts. So a test takes rules from `@game/core`, and from the app only plain values.
 */
it('takes nothing from the app that imports something itself', () => {
  const tests = readdirSync(join(root, 'e2e'), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !name.includes('zz-') && !name.includes('node_modules'))
    .map((name) => join(root, 'e2e', name));
  const taken = tests.flatMap((file) =>
    importsOf(file)
      .filter((path) => path.includes('apps/mobile/'))
      .map((path) => ({ by: relative(root, file), file: join(dirname(file), path) })),
  );
  expect(taken.length).toBeGreaterThan(0);
  const wrong = taken
    .filter(({ file }) => importsOf(file).length)
    .map(({ by, file }) => `${by} takes ${relative(root, file)}`);
  expect(wrong).toEqual([]);
});
