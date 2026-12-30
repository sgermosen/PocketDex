/** Photos of the real app: a scene stays until its own photo is there, however long the computer around the pretend phone needs. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const note = vi.hoisted(() => ({ text: null as string | null }));
vi.mock('expo-file-system', () => ({
  Paths: { document: 'documents' },
  File: class {
    constructor(...parts: string[]) {
      if (parts.join('/') !== 'documents/parade.txt') throw new Error(`Nobody writes into ${parts.join('/')}`);
    }
    exists = note.text !== null;
    textSync = (): string => note.text ?? '';
  },
}));
const { taken } = await import('../src/debug/taken.ts');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** After how many seconds does the next scene begin? null = not within five minutes. */
async function goesOnAfter(name: string, writes: readonly [seconds: number, text: string][] = []): Promise<number> {
  const start = Date.now();
  let end = Number.NaN;
  void taken(name).then(() => (end = Date.now()));
  for (const [seconds, text] of writes) setTimeout(() => (note.text = text), seconds * 1000);
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  return Math.round((end - start) / 1000);
}

it('waits for its own photo, however slow the first ones are', async () => {
  note.text = '';
  expect(await goesOnAfter('screen-story', [[27, 'screen-story']])).toBe(27);
  // the name of the one before still stands there
  const late: [number, string][] = [
    [1, 'screen-story'],
    [40, 'screen-friends'],
  ];
  expect(await goesOnAfter('screen-friends', late)).toBe(40);
});

it('shows the others all the same when nobody takes photos any more', async () => {
  note.text = '';
  expect(await goesOnAfter('screen-story')).toBe(120);
});

it('stands still for seven seconds where nobody can write into the app', async () => {
  note.text = null;
  expect(await goesOnAfter('screen-story')).toBe(7);
});
