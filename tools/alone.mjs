import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { gitIn } from './git.mjs';

/** Two saves at the same moment in one folder would mix up their lists of files: whoever comes second waits for the first. */
export async function alone(root, work) {
  const lock = join(gitIn(root)('rev-parse', '--absolute-git-dir'), 'save-lock');
  for (;;) {
    try {
      writeFileSync(lock, String(process.pid), { flag: 'wx' });
      break;
    } catch (problem) {
      if (problem.code !== 'EEXIST') throw problem;
    }
    try {
      process.kill(Number(readFileSync(lock, 'utf8')) || process.pid, 0);
      await sleep(200);
    } catch (problem) {
      // whoever held it was cut off
      if (problem.code === 'ESRCH') rmSync(lock, { force: true });
    }
  }
  try {
    return await work();
  } finally {
    rmSync(lock, { force: true });
  }
}
