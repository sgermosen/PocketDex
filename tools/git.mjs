import { execFileSync } from 'node:child_process';

/** git in one folder. Fails when git fails; what git says about it stands in `stderr` of the error. */
export const gitIn =
  (folder, env = {}, timeout = undefined) =>
  (...args) =>
    execFileSync('git', args, {
      cwd: folder,
      encoding: 'utf8',
      env: { ...process.env, ...env },
      maxBuffer: 1e9,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout,
    }).trim();
