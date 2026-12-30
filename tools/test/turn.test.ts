import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { turn } from '../turn.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let queue = '';
beforeEach(() => {
  queue = mkdtempSync(join(tmpdir(), 'turns-'));
});
afterEach(() => rmSync(queue, { recursive: true, force: true }));

describe('a computer that belongs to everybody', () => {
  it('works on two things at once, in the order in which they came', async () => {
    const begun: number[] = [];
    let now = 0;
    let most = 0;
    const work = (one: number) => async () => {
      begun.push(one);
      most = Math.max(most, ++now);
      await sleep(60);
      now--;
      return one;
    };
    const waited: number[] = [];
    const all = [1, 2, 3, 4, 5].map((one) => turn(queue, 2, work(one), (others: number) => waited.push(others)));
    expect(await Promise.all(all)).toEqual([1, 2, 3, 4, 5]);
    expect(begun).toEqual([1, 2, 3, 4, 5]);
    expect(most).toBe(2);
    expect(waited).toEqual([2, 3, 4]);
    expect(readdirSync(queue), 'nobody is left standing').toEqual([]);
  });

  it('does not wait for somebody who was cut off, and leaves the queue when the work fails', async () => {
    const { pid } = spawnSync(process.execPath, ['-e', '']);
    writeFileSync(join(queue, `000000000000001-${pid}-0`), '');
    await expect(
      turn(queue, 1, async () => {
        throw new Error('no browser');
      }),
    ).rejects.toThrow('no browser');
    expect(readdirSync(queue)).toEqual([]);
  });

  it('gives back what the command said', () => {
    const run = (...command: string[]) =>
      spawnSync(process.execPath, ['tools/turn.mjs', ...command], { cwd: ROOT, encoding: 'utf8' });
    expect(run(process.execPath, '-e', 'console.log("hello"); process.exitCode = 7')).toMatchObject({
      status: 7,
      stdout: 'hello\n',
    });
    expect(run('there-is-no-such-command').status).toBe(127);
    expect(run().status).toBe(2);
  });
});
