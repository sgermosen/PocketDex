/**
 * Waits for its turn, so that ten agents in one folder do not start ten browsers in the same minute:
 *   node tools/turn.mjs npm run e2e -- album
 *   TURNS=2 node tools/turn.mjs npx vitest run --project server accounts/
 * First come, first served. As many commands run at once as the computer has processors, or as TURNS says.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitIn } from './git.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function isThere(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (problem) {
    return problem.code === 'EPERM';
  }
}

/** How many came before this ticket and are still there. Whoever was cut off leaves the queue. */
function inFront(folder, ticket) {
  const earlier = readdirSync(folder).filter((name) => name < ticket);
  const gone = earlier.filter((name) => !isThere(Number(name.split('-')[1])));
  for (const name of gone) rmSync(join(folder, name), { force: true });
  return earlier.length - gone.length;
}

let drawn = 0;
/**
 * Does the work as soon as fewer than `atOnce` others are in front.
 * @template T
 * @param {string} folder
 * @param {number} atOnce
 * @param {() => Promise<T>} work
 * @param {(others: number) => void} [wait] hears once how many are in front
 */
export async function turn(folder, atOnce, work, wait = () => {}) {
  mkdirSync(folder, { recursive: true });
  const ticket = `${String(Date.now()).padStart(15, '0')}-${process.pid}-${drawn++}`;
  writeFileSync(join(folder, ticket), '');
  try {
    const others = inFront(folder, ticket);
    if (others >= atOnce) wait(others);
    while (inFront(folder, ticket) >= atOnce) await sleep(500);
    return await work();
  } finally {
    rmSync(join(folder, ticket), { force: true });
  }
}

/** The exit code of the command. A signal to us is meant for it. */
const run = ([command, ...args]) =>
  new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
    const pass = (signal) => child.kill(signal);
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, pass);
    child.on('error', fail);
    child.on('exit', (code) => done(code ?? 1));
  });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv.slice(2);
  if (!command.length) {
    console.error('node tools/turn.mjs <command that keeps the computer busy>');
    process.exitCode = 2;
  } else {
    // all working copies of this repository on this computer stand in the same queue
    const queue = join(resolve(ROOT, gitIn(ROOT)('rev-parse', '--git-common-dir')), 'turns');
    const atOnce = Number(process.env.TURNS) || Math.max(2, availableParallelism());
    process.exitCode = await turn(
      queue,
      atOnce,
      () => run(command),
      (others) => console.error(`Waiting for a turn, ${others} in front, ${atOnce} at once.`),
    ).catch((problem) => {
      console.error(problem.message);
      return 127;
    });
  }
}
