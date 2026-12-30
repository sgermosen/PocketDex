import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let folder = '';
const says = (...path: string[]): string => {
  const { stdout, stderr } = spawnSync(process.execPath, [join(folder, ...path)], { encoding: 'utf8' });
  expect(stderr).toBe('');
  return stdout.trim();
};

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'started-'));
  mkdirSync(join(folder, 'real'));
  const own = new URL('../started.mjs', import.meta.url).href;
  writeFileSync(
    join(folder, 'real', 'check.mjs'),
    `import { isStarted } from '${own}';\nif (isStarted(import.meta.url)) console.log('checked');\n`,
  );
  writeFileSync(join(folder, 'real', 'reader.mjs'), "import './check.mjs';\n");
  symlinkSync(join(folder, 'real'), join(folder, 'link'));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe('a tool', () => {
  it('works when it is started', () => expect(says('real', 'check.mjs')).toBe('checked'));
  it('works through a link as well, and does not look green without a check', () =>
    expect(says('link', 'check.mjs')).toBe('checked'));
  it('says nothing when another one only reads it', () => expect(says('real', 'reader.mjs')).toBe(''));
});
