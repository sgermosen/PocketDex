// Type-checks every workspace in parallel. Usage: node tools/typecheck.mjs [name ...]
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

const all = [...['packages', 'apps'].flatMap((d) => readdirSync(d).map((n) => `${d}/${n}`)), 'e2e', 'tools'];
const wanted = process.argv.slice(2);
const targets = all.filter(
  (p) => existsSync(`${p}/tsconfig.json`) && (!wanted.length || wanted.some((w) => p.endsWith(w))),
);

const run = (dir) =>
  new Promise((resolve) => {
    let out = '';
    const p = spawn('npx', ['tsc', '--noEmit', '-p', dir], { shell: process.platform === 'win32' });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ dir, code, out }));
  });

const results = await Promise.all(targets.map(run));
let failed = false;
for (const r of results) {
  console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.dir}`);
  if (r.code !== 0) {
    failed = true;
    console.log(r.out);
  }
}
process.exit(failed ? 1 : 0);
