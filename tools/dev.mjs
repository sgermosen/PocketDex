/**
 * `npm run dev`: the whole game on this computer. Needs no account, no key and no other program.
 *   npm run dev                  server, console and app
 *   npm run dev -- server app    only some of them
 *
 *   app      http://localhost:8081          the game in a browser; the tab at the left edge has buttons to walk, to wait and to pay
 *   admin    http://localhost:5173          the operations console
 *   server   http://localhost:8787/healthz  with an embedded database in .data/, pretended payments and an invented town
 *
 * Ctrl+C stops everything.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { write as writeLegalTexts } from './legal-texts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const PARTS = {
  server: { port: 8787, colour: 36, script: ['run', 'dev', '-w', '@game/server'] },
  admin: { port: 5173, colour: 35, script: ['run', 'dev', '-w', '@game/admin'] },
  app: { port: 8081, colour: 33, script: ['run', 'web', '-w', '@game/mobile', '--', '--port', '8081'] },
};

const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !(name in PARTS));
if (unknown.length) {
  console.error(`There is no part "${unknown.join(', ')}". There are: ${Object.keys(PARTS).join(', ')}`);
  process.exit(1);
}
const names = Object.keys(PARTS).filter((name) => !wanted.length || wanted.includes(name));

const taken = (port) =>
  new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => resolve(true) ?? socket.destroy());
    socket.once('error', () => resolve(false));
  });
for (const name of names)
  if (await taken(PARTS[name].port)) {
    console.error(
      `Port ${PARTS[name].port} is already used, so the ${name} cannot start. Is it running in another window?`,
    );
    process.exit(1);
  }
if (!existsSync(join(root, 'build/assets/manifest.json')))
  console.log(
    'There are no 3D models yet, so everybody looks like a cloud. Build them once, it takes some minutes: npm run assets\n',
  );

// they are not in git, and somebody may have pulled new ones since `npm ci`
if (names.includes('app')) writeLegalTexts();

const label = (name) => (process.stdout.isTTY ? `\x1b[${PARTS[name].colour}m${name.padEnd(7)}\x1b[0m` : name.padEnd(7));
let stopping = false;
const running = new Map();

for (const name of names) {
  // a process group of its own: npm, tsx and Metro start more processes, and all of them have to stop
  const child = spawn('npm', PARTS[name].script, {
    cwd: root,
    detached: process.platform !== 'win32',
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, BROWSER: 'none', EXPO_NO_TELEMETRY: '1', FORCE_COLOR: process.stdout.isTTY ? '1' : '0' },
  });
  running.set(name, child);
  for (const stream of [child.stdout, child.stderr])
    createInterface({ input: stream }).on('line', (line) => line.trim() && console.log(`${label(name)} ${line}`));
  child.on('exit', (code) => {
    running.delete(name);
    if (!stopping) {
      console.log(`${label(name)} has stopped (${code ?? 'killed'})`);
      stop(code || 1);
    } else if (!running.size) process.exit(process.exitCode ?? 0);
  });
}

function tell(child, signal) {
  try {
    if (process.platform === 'win32') child.kill();
    else process.kill(-child.pid, signal);
  } catch {}
}
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of running.values()) tell(child, 'SIGTERM');
  setTimeout(() => {
    for (const child of running.values()) tell(child, 'SIGKILL');
    process.exit(code);
  }, 6_000).unref();
  if (!running.size) process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop());
