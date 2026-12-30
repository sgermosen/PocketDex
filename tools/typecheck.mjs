// Type-checks every workspace. Usage: node tools/typecheck.mjs [name ...]
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBrowserTests } from './browser-imports.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** Started directly: npx looks around for half a second before it finds the very same file. */
const compiler = path.join(root, 'node_modules/typescript/bin/tsc');
/** The compiler uses several cores itself. More copies than this only take memory from each other. */
const atOnce = Math.max(1, Math.ceil(availableParallelism() / 2));
const notOurs = new Set(['node_modules', 'dist', 'build', 'coverage']);

const folders = (parent) =>
  (existsSync(path.join(root, parent)) ? readdirSync(path.join(root, parent), { withFileTypes: true }) : [])
    .filter((x) => x.isDirectory())
    .map((x) => `${parent}/${x.name}`);

const hasTypeScript = (dir) =>
  readdirSync(path.join(root, dir), { withFileTypes: true }).some((x) =>
    x.isDirectory()
      ? !notOurs.has(x.name) && !x.name.startsWith('.') && hasTypeScript(`${dir}/${x.name}`)
      : /\.[cm]?tsx?$/.test(x.name),
  );

const check = (dir) => {
  if (!existsSync(path.join(root, dir, 'tsconfig.json'))) {
    return { dir, code: 1, out: 'There is TypeScript in it but no tsconfig.json, so nobody checks it.\n' };
  }
  return new Promise((resolve) => {
    let out = '';
    const p = spawn(process.execPath, [compiler, '--noEmit', '-p', dir], { cwd: root });
    for (const stream of [p.stdout, p.stderr]) stream.on('data', (d) => (out += d));
    p.on('error', (e) => resolve({ dir, code: 1, out: `${e.message}\n` }));
    p.on('close', (code) => {
      const wrong = dir === 'e2e' ? readBrowserTests(root).wrong : [];
      resolve({ dir, code: code || Number(wrong.length > 0), out: [out, ...wrong].join('\n') });
    });
  });
};

const wanted = process.argv.slice(2);
const all = [...folders('packages'), ...folders('apps'), 'e2e', 'tools'].filter(
  (d) => existsSync(path.join(root, d)) && hasTypeScript(d),
);
const unknown = wanted.filter((w) => !all.some((d) => d.endsWith(w)));
if (unknown.length) {
  console.error(`No workspace is called ${unknown.join(', ')}. There are: ${all.join(', ')}`);
  process.exit(1);
}

const queue = all.filter((d) => !wanted.length || wanted.some((w) => d.endsWith(w)));
const results = new Map();
const helper = async () => {
  for (let dir = queue.shift(); dir; dir = queue.shift()) results.set(dir, await check(dir));
};
await Promise.all(Array.from({ length: atOnce }, helper));

let failed = 0;
for (const dir of all) {
  const r = results.get(dir);
  if (!r) continue;
  console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${dir}`);
  if (r.code === 0) continue;
  failed++;
  console.log(r.out);
}
process.exit(failed ? 1 : 0);
