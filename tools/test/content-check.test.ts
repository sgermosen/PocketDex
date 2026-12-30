import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const check = (...options: string[]) => {
  const { status, stdout, stderr } = spawnSync('npx', ['tsx', 'tools/content-check.ts', ...options], {
    cwd: root,
    encoding: 'utf8',
  });
  return { code: status, out: stdout + stderr };
};

it.each([[], ['--only=shared']])(
  'content:check is red for a language that nobody has begun, whatever is asked for: %s',
  (...only) => {
    const { code, out } = check('--language=xx', ...only);
    expect(out).toContain('ERROR   language xx: has no texts yet');
    expect(code).toBe(1);
  },
);
