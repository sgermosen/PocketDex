import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../typecheck.mjs', import.meta.url));
/** Started from another folder on purpose: the script has to find the repository itself. */
const run = (...names: string[]) =>
  spawnSync(process.execPath, [script, ...names], { cwd: tmpdir(), encoding: 'utf8' });

describe('npm run typecheck', () => {
  it('checks only the workspaces that are asked for', () => {
    const { status, stdout } = run('packages/glb');
    expect(stdout.trim()).toBe('ok   packages/glb');
    expect(status).toBe(0);
  }, 60_000);

  it('does not say "fine" when a name is wrong', () => {
    const { status, stderr } = run('packages/no-such-thing');
    expect(status).toBe(1);
    expect(stderr).toContain('packages/no-such-thing');
    expect(stderr).toContain('packages/core');
  });
});
