/**
 * Some files have a version for the phone (`bytes.native.ts`) beside the one for the browser (`bytes.ts`). The bundler chooses only when the import has
 * no ending. With './bytes.ts' the phone gets the version of the browser, and neither the types nor a browser test notice it: see tasks/T-140.
 */
import { globSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { expect, it } from 'vitest';

const SOURCE = resolve(import.meta.dirname, '../src');
const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE }).map((file) => resolve(SOURCE, file));
const VERSION = /\.(?:native|android|ios|web)(\.tsx?)$/;
const twofold = new Set(files.filter((file) => VERSION.test(file)).map((file) => file.replace(VERSION, '$1')));

/** Every address with an ending that is still there when the app runs. `import type` is gone by then. */
function addressesOf(source: string): string[] {
  const sentence =
    /\b(?:import|export)\s+(type\s)?[^'";]*?\bfrom\s*'(\.[^']+\.tsx?)'|\b(?:import|require)\s*\(?\s*'(\.[^']+\.tsx?)'/g;
  return [...source.matchAll(sentence)].flatMap(([, type, from, alone]) => (type ? [] : [(from ?? alone)!]));
}

it('imports a file with a version for the phone without its ending', () => {
  expect(twofold.size).toBeGreaterThan(5);
  const wrong = files.flatMap((file) =>
    addressesOf(readFileSync(file, 'utf8'))
      .filter((address) => twofold.has(resolve(dirname(file), address)))
      .map((address) => `${relative(SOURCE, file)}: write '${address.replace(/\.tsx?$/, '')}' instead of '${address}'`),
  );
  expect(wrong).toEqual([]);
});
