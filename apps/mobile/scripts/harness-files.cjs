/**
 * Copies the WebAssembly builds of the 3D engine and of Skia from node_modules to public/, where the test
 * harness loads them. Files that are already there and unchanged are left alone.
 * Runs by itself from metro.config.js; by hand: node scripts/harness-files.cjs
 */
const { copyFileSync, existsSync, mkdirSync, renameSync, statSync } = require('node:fs');
const { dirname, join } = require('node:path');

const publicDir = join(__dirname, '..', 'public');
const packageDir = (name) => dirname(require.resolve(`${name}/package.json`, { paths: [join(__dirname, '..')] }));

const FILES = [
  ...['viro-web.js', 'viro-web.wasm', 'viro-web.data'].map((file) => ({
    from: () => join(packageDir('@reactvision/viro-web-renderer'), 'wasm', file),
    to: join('viro', file),
  })),
  { from: () => join(packageDir('canvaskit-wasm'), 'bin', 'full', 'canvaskit.wasm'), to: 'canvaskit.wasm' },
];

function copyHarnessFiles() {
  for (const file of FILES) {
    const from = file.from();
    const to = join(publicDir, file.to);
    const source = statSync(from);
    if (existsSync(to) && statSync(to).size === source.size && statSync(to).mtimeMs >= source.mtimeMs) continue;
    mkdirSync(dirname(to), { recursive: true });
    // Several exports may run at the same time: write aside, then swap in one step.
    const temporary = `${to}.${process.pid}`;
    copyFileSync(from, temporary);
    renameSync(temporary, to);
  }
}

module.exports = { copyHarnessFiles };
if (require.main === module) copyHarnessFiles();
