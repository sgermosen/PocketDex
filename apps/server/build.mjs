/**
 * Puts the server into dist/: main.js (the server) and cli.js (its tool) with all packages, the content of the game
 * and the migrations. `node dist/main.js` then needs nothing but Node 22, brand.json and package.json beside it.
 *
 *   node build.mjs [folder]     default: dist
 */
import { cpSync, rmSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = resolve(process.argv[2] ?? join(here, 'dist'));

/**
 * Not in the bundle. The embedded database brings files of its own and is only for a checkout; the others are faster
 * replacements that their packages look for and can do without.
 */
const LEFT_OUT = ['@electric-sql/pglite', 'pg-native', 'bufferutil', 'utf-8-validate'];

rmSync(out, { recursive: true, force: true });
const { metafile } = await build({
  absWorkingDir: here,
  entryPoints: { main: 'src/main.ts', cli: 'src/cli.ts' },
  outdir: out,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  external: LEFT_OUT,
  // many packages are still CommonJS and expect these names
  banner: {
    js: [
      "import { createRequire as nodeCreateRequire } from 'node:module';",
      "import { dirname as nodeDirname } from 'node:path';",
      "import { fileURLToPath as nodeFileURLToPath } from 'node:url';",
      'const require = nodeCreateRequire(import.meta.url);',
      'const __filename = nodeFileURLToPath(import.meta.url);',
      'const __dirname = nodeDirname(__filename);',
    ].join('\n'),
  },
  legalComments: 'external',
  metafile: true,
  logLevel: 'warning',
});
cpSync(join(here, 'src/db/migrations'), join(out, 'migrations'), { recursive: true });

// a package that is missing in the bundle would only be noticed when the image starts
const known = new Set([...LEFT_OUT, ...builtinModules, ...builtinModules.map((name) => `node:${name}`)]);
const missing = Object.values(metafile.outputs)
  .flatMap((file) => file.imports.filter((i) => i.external && !known.has(i.path)))
  .map((i) => i.path);
if (missing.length) {
  console.error(`Not in the bundle: ${[...new Set(missing)].join(', ')}`);
  process.exit(1);
}
for (const [name, { bytes }] of Object.entries(metafile.outputs))
  if (name.endsWith('.js')) console.log(`${basename(name).padEnd(8)} ${(bytes / 1024 / 1024).toFixed(1)} MB`);
