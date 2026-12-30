import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { lastMoment, lastWords } from '../last-words.mjs';

const work = mkdtempSync(join(tmpdir(), 'last-words-test-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

interface Told {
  signal?: number;
  step?: bigint;
  stack?: bigint[];
  name?: string;
}
/** The smallest file of this kind that an emulator could leave behind: two libraries, one thread, one fault. */
function dump({ signal = 11, step = 0x10_010n, stack = [], name = 'Render' }: Told = {}): Buffer {
  const all = Buffer.alloc(4096);
  let free = 32 + 4 * 12;
  const put = (size: number): number => {
    const at = free;
    free += size;
    return at;
  };
  const words = (text: string): number => {
    const at = put(4 + text.length * 2);
    all.writeUInt32LE(text.length * 2, at);
    all.write(text, at + 4, 'utf16le');
    return at;
  };
  all.write('MDMP', 0, 'latin1');
  all.writeUInt32LE(4, 8);
  all.writeUInt32LE(32, 12);
  const part = (index: number, kind: number, size: number): number => {
    const at = put(size);
    [kind, size, at].forEach((one, i) => {
      all.writeUInt32LE(one, 32 + index * 12 + i * 4);
    });
    return at;
  };

  const libraries = part(0, 4, 4 + 2 * 108);
  all.writeUInt32LE(2, libraries);
  for (const [i, [from, path]] of (
    [
      [0x10_000n, '/sdk/emulator/lib64/libdraws.so'],
      [0x20_000n, '/lib/libc.so.6'],
    ] as const
  ).entries()) {
    all.writeBigUInt64LE(from, libraries + 4 + i * 108);
    all.writeUInt32LE(0x1000, libraries + 4 + i * 108 + 8);
    all.writeUInt32LE(words(path), libraries + 4 + i * 108 + 20);
  }

  const knows = put(1232);
  all.writeBigUInt64LE(0x7f_0010n, knows + 0x98);
  all.writeBigUInt64LE(step, knows + 0xf8);
  const lies = put(16 + stack.length * 8);
  // two places that the thread has already left: they lie below the end of its stack
  all.writeBigUInt64LE(0x20_999n, lies);
  stack.forEach((one, i) => {
    all.writeBigUInt64LE(one, lies + 16 + i * 8);
  });
  const threads = part(1, 3, 4 + 48);
  all.writeUInt32LE(1, threads);
  all.writeUInt32LE(77, threads + 4);
  all.writeBigUInt64LE(0x7f_0000n, threads + 4 + 24);
  all.writeUInt32LE(16 + stack.length * 8, threads + 4 + 32);
  all.writeUInt32LE(lies, threads + 4 + 36);

  const fault = part(2, 6, 168);
  all.writeUInt32LE(77, fault);
  all.writeUInt32LE(signal, fault + 8);
  all.writeBigUInt64LE(0x18n, fault + 24);
  all.writeUInt32LE(knows, fault + 164);

  const names = part(3, 24, 4 + 12);
  all.writeUInt32LE(1, names);
  all.writeUInt32LE(77, names + 4);
  all.writeBigUInt64LE(BigInt(words(name)), names + 8);
  return all.subarray(0, free);
}

describe('the last moment of an emulator', () => {
  it('tells the signal, the thread and the way through the libraries', () => {
    expect(lastMoment(dump({ stack: [0x10_020n, 5n, 0x20_030n] }))).toBe(
      'SIGSEGV at 0x18 in "Render": libdraws.so+0x10 < libdraws.so+0x20 < libc.so.6+0x30',
    );
  });

  it('gives the plain number of what it does not know', () => {
    expect(lastMoment(dump({ signal: 31, step: 0x5n, name: 'x' }))).toBe('signal 31 at 0x18 in "x": 0x5');
  });

  it('is nothing in any other file', () => {
    expect(lastMoment(Buffer.from('something else, long enough to be read'))).toBeNull();
  });
});

describe('what an emulator has left behind', () => {
  const folder = join(work, 'android-somebody');
  const leaves = (name: string, bytes: Buffer, at: number): void => {
    mkdirSync(join(folder, 'emu-crash-1.db', 'pending'), { recursive: true });
    const path = join(folder, 'emu-crash-1.db', 'pending', name);
    writeFileSync(path, bytes);
    utimesSync(path, at, at);
  };

  it('is told once, the newest first', () => {
    expect(lastWords(folder)).toBe('');
    leaves('b.dmp', dump({ signal: 6 }), 200);
    leaves('a.dmp', dump(), 100);
    expect(lastWords(folder)).toContain('SIGABRT');
    expect(lastWords(folder)).toBe('');
    leaves('c.dmp', dump(), 300);
    expect(lastWords(folder)).toContain('SIGSEGV');
  });

  it('never stops the program that asks', () => {
    leaves('d.dmp', dump().subarray(0, 60), 400);
    expect(lastWords(folder)).toMatch(/d\.dmp cannot be read/);
    leaves('e.dmp', Buffer.alloc(100), 500);
    expect(lastWords(folder)).toMatch(/e\.dmp says nothing/);
  });
});
