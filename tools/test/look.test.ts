import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { asText, readLog, wish, wishesIn } from '../look.mjs';
import { alone } from '../save.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const TIME = '2026-12-30T02:55:12.1234567Z ';

describe('a look at a screen on a machine of GitHub', () => {
  it('is asked for in the message of a commit, between everything else that stands there', () => {
    const wanted = { name: 'album-mb1', files: 'album shop', titles: 'new|two "friends"' };
    const whole = { name: 'saga-mb2', files: 'saga', titles: '' };
    const message = ['Work in progress: T-040', wish(wanted), 'Look at all 368 Brumigos', wish(whole), 'Signed: me'];
    expect(wishesIn(message.join('\n\n'))).toEqual([wanted, whole]);
  });

  it('takes nothing that could be a command or a path', () => {
    for (const files of ['../secrets', 'album;ls', '$(ls)', '-c', 'album -c other', 'album  shop', ''])
      expect(wishesIn(wish({ name: 'try', files, titles: '' }))).toEqual([]);
  });

  it('brings back what the tests said, and every picture byte for byte', () => {
    const picture = readFileSync(join(root, 'apps/mobile/assets/icon.png')).subarray(0, 20_000);
    const log = [
      '##[group]Run node tools/look.mjs',
      'LOOK BEGINS',
      '  \u001b[32m✓\u001b[39m  1 e2e/album.spec.ts:12:1 › new (3.2s)',
      'LOOK ENDS',
      asText('album/new.en.png', picture),
      asText('../../outside.png', picture),
      'Post job cleanup.',
    ]
      .join('\n')
      .split('\n')
      .map((line) => TIME + line)
      .join('\r\n');
    const { said, pictures } = readLog(log);
    expect(said).toBe('✓  1 e2e/album.spec.ts:12:1 › new (3.2s)');
    expect([...pictures.keys()]).toEqual(['album/new.en.png']);
    expect(pictures.get('album/new.en.png')?.equals(picture)).toBe(true);
  });
});

describe('two saves in one folder', () => {
  const folder = mkdtempSync(join(tmpdir(), 'two-saves-'));
  const lock = join(folder, '.git', 'save-lock');
  execFileSync('git', ['init', '--quiet', folder]);
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('come one after the other, also when the first one fails', async () => {
    const order: string[] = [];
    const work = (name: string, fails = false) =>
      alone(folder, async () => {
        order.push(`${name} begins`);
        await new Promise((done) => setTimeout(done, 50));
        order.push(`${name} ends`);
        if (fails) throw new Error(name);
      });
    const both = await Promise.allSettled([work('first', true), work('second')]);
    expect(both.map((one) => one.status)).toEqual(['rejected', 'fulfilled']);
    expect(order).toEqual(['first begins', 'first ends', 'second begins', 'second ends']);
    expect(existsSync(lock)).toBe(false);
  });

  it('do not wait for one that was cut off', async () => {
    // no process has this number: Linux and macOS stop far below
    writeFileSync(lock, '2147483646');
    expect(await alone(folder, async () => 'saved')).toBe('saved');
  });
});
