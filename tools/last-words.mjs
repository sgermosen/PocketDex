/**
 * Why did the emulator end? It says nothing about it, but it leaves its last moment behind in a file (a "minidump"), in the folder that it names when it
 * starts: "Storing crashdata in". This reads out of it what a person needs: the signal, the thread, and through which libraries that thread had come.
 * Asked by obituary() in parade.mjs. By hand: node tools/last-words.mjs <file.dmp>
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SIGNALS = { 4: 'SIGILL', 5: 'SIGTRAP', 6: 'SIGABRT', 7: 'SIGBUS', 8: 'SIGFPE', 11: 'SIGSEGV' };
/** The parts of such a file, with the numbers that the format gives them. */
const [THREADS, LIBRARIES, FAULT, NAMES] = [3, 4, 6, 24];
/** Where the end of its stack and its next step stand in what a processor (x86-64) knows about a thread. */
const [STACK, STEP] = [0x98, 0xf8];
/** So many places on the stack tell where a thread has come from. */
const PLACES = 14;

/** null = this is no such file, or nothing went wrong in it. */
export function lastMoment(dump) {
  if (dump.toString('latin1', 0, 4) !== 'MDMP') return null;
  const parts = new Map();
  for (let i = 0; i < dump.readUInt32LE(8); i++) {
    const at = dump.readUInt32LE(12) + i * 12;
    parts.set(dump.readUInt32LE(at), dump.readUInt32LE(at + 8));
  }
  const fault = parts.get(FAULT);
  if (fault === undefined) return null;
  const words = (at) => dump.toString('utf16le', at + 4, at + 4 + dump.readUInt32LE(at));
  /** Where the entries of a part stand, each of them `size` bytes long. */
  const entries = (part, size) => {
    const from = parts.get(part);
    return from === undefined ? [] : Array.from({ length: dump.readUInt32LE(from) }, (_, i) => from + 4 + i * size);
  };

  const libraries = entries(LIBRARIES, 108).map((at) => ({
    from: dump.readBigUInt64LE(at),
    to: dump.readBigUInt64LE(at) + BigInt(dump.readUInt32LE(at + 8)),
    name: basename(words(dump.readUInt32LE(at + 20))),
  }));
  const place = (address) => {
    const one = libraries.find(({ from, to }) => address >= from && address < to);
    return one ? `${one.name}+0x${(address - one.from).toString(16)}` : null;
  };

  const [who, signal, address] = [
    dump.readUInt32LE(fault),
    dump.readUInt32LE(fault + 8),
    dump.readBigUInt64LE(fault + 24),
  ];
  const knows = dump.readUInt32LE(fault + 164);
  const step = dump.readBigUInt64LE(knows + STEP);
  const way = [place(step) ?? `0x${step.toString(16)}`];
  const thread = entries(THREADS, 48).find((at) => dump.readUInt32LE(at) === who);
  if (thread !== undefined) {
    const [begins, size, lies] = [
      dump.readBigUInt64LE(thread + 24),
      dump.readUInt32LE(thread + 32),
      dump.readUInt32LE(thread + 36),
    ];
    const unused = Math.max(0, Number(dump.readBigUInt64LE(knows + STACK) - begins));
    for (let at = lies + unused; at + 8 <= lies + size && way.length <= PLACES; at += 8) {
      const from = place(dump.readBigUInt64LE(at));
      if (from) way.push(from);
    }
  }
  const named = entries(NAMES, 12).find((at) => dump.readUInt32LE(at) === who);
  const name = named === undefined ? `thread ${who}` : words(Number(dump.readBigUInt64LE(named + 4)));
  return `${SIGNALS[signal] ?? `signal ${signal}`} at 0x${address.toString(16)} in "${name}": ${way.join(' < ')}`;
}

/** Each end is told once. */
const told = new Set();
/** What the newest end of an emulator on this computer has left behind. '' = nothing new. */
export function lastWords(folder = join(tmpdir(), `android-${userInfo().username}`)) {
  if (!existsSync(folder)) return '';
  const files = readdirSync(folder, { recursive: true })
    .filter((one) => one.endsWith('.dmp') && !told.has(one))
    .map((one) => ({ one, at: statSync(join(folder, one)).mtimeMs }))
    .sort((a, b) => a.at - b.at);
  for (const { one } of files) told.add(one);
  const newest = files.at(-1)?.one;
  if (!newest) return '';
  try {
    return lastMoment(readFileSync(join(folder, newest))) ?? `${newest} says nothing`;
  } catch (problem) {
    return `${newest} cannot be read: ${problem.message}`;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(lastMoment(readFileSync(process.argv[2])) ?? 'Nothing went wrong in this file.');
