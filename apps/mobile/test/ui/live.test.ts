/** What changes by itself reaches the ear on both kinds of phones: there is one way for it, and what it says at which moment. */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactNode } from 'react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { How } from '../../src/ui/text/live.ts';
import { tellListener, useLive, wordsOf } from '../../src/ui/text/live.ts';

const phone = vi.hoisted(() => ({ OS: 'ios', said: [] as string[] }));
vi.mock('react-native', () => ({
  Platform: phone,
  AccessibilityInfo: {
    isScreenReaderEnabled: async () => false,
    addEventListener: () => undefined,
    announceForAccessibility: (text: string) => phone.said.push(text),
    announceForAccessibilityWithOptions: (text: string, { queue }: { queue: boolean }) =>
      phone.said.push(queue ? text : `at once: ${text}`),
  },
}));
/** There is no glass here, so these few lines stand for React: one component, its memory, and its effects after every picture. */
const memory = vi.hoisted(() => ({ at: 0, slots: [] as unknown[], effects: [] as Array<() => void> }));
vi.mock('react', async (original) => {
  const slot = <T>(first: () => T): [T, (next: T) => void] => {
    const at = memory.at++;
    if (!(at in memory.slots)) memory.slots[at] = first();
    return [memory.slots[at] as T, (next) => void (memory.slots[at] = next)];
  };
  return {
    ...(await original<typeof import('react')>()),
    useState: (first: () => unknown) => slot(first),
    useRef: (first: unknown) => slot(() => ({ current: first }))[0],
    useEffect: (effect: () => (() => void) | undefined, on: unknown[]) => {
      const [before, keep] = slot<{ on?: unknown[]; end?: (() => void) | undefined }>(() => ({}));
      if (before.on?.every((one, i) => one === on[i])) return;
      memory.effects.push(() => {
        before.end?.();
        keep({ on, end: effect() });
      });
    },
  };
});
const room = vi.hoisted(() => ({ stands: false, front: true }));
vi.mock('../../src/ui/surfaces/room.ts', () => ({
  BEGINS_MS: 380,
  useRoom: () => ({ stands: () => room.stands, isHeard: () => room.front }),
}));

/** The next picture of it. The result is the live region that Android gets. */
function draw(text: string | null, how?: How): How | 'none' {
  memory.at = 0;
  memory.effects = [];
  // biome-ignore lint/correctness/useHookAtTopLevel: every call of draw() is one picture of the same component
  const region = useLive(text, how);
  for (const effect of memory.effects) effect();
  return region;
}
beforeEach(() => {
  vi.useFakeTimers();
  memory.slots = [];
  phone.OS = 'ios';
  phone.said = [];
  Object.assign(room, { stands: false, front: true });
});

describe('an iPhone', () => {
  it('is told every new text, but not the one that a screen brings along: the reader begins at its title', () => {
    draw('Two thumbs, please');
    expect(phone.said).toEqual([]);
    room.stands = true;
    draw('Now the other one');
    draw('Now the other one');
    expect(phone.said).toEqual(['Now the other one']);
  });

  it('is told what appears later on a screen that stands already', () => {
    room.stands = true;
    draw('The password is not right');
    expect(phone.said).toEqual(['The password is not right']);
  });

  it('hears the title of a page first: what changes while it comes waits, because the title would cut it off', () => {
    draw('An empty chair', 'assertive');
    draw('Two hearts');
    draw('Three hearts', 'assertive');
    vi.advanceTimersByTime(380);
    expect(phone.said).toEqual([]);
    vi.runAllTimers();
    expect(phone.said, 'and only what is still true').toEqual(['Three hearts']);
  });

  it('hears the same reason again when it was gone in between', () => {
    room.stands = true;
    draw(null);
    draw('Too short');
    draw(null);
    draw('Too short');
    expect(phone.said).toEqual(['Too short', 'Too short']);
  });

  it('is not told what changes below another page or a question, and does not catch up on it', () => {
    draw('Nobody sits here');
    room.front = false;
    draw('Somebody has come');
    vi.runAllTimers();
    room.front = true;
    draw('Somebody has come');
    vi.runAllTimers();
    expect(phone.said).toEqual([]);
  });

  it('waits until the reader has finished, but of a number only the newest one counts', () => {
    draw('3', 'assertive');
    room.stands = true;
    draw('4', 'assertive');
    tellListener('A friend');
    expect(phone.said).toEqual(['at once: 4', 'A friend']);
  });
});

describe('an Android phone', () => {
  beforeEach(() => {
    phone.OS = 'android';
  });

  it('reads its live region by itself, so nothing is said twice', () => {
    expect(draw('One')).toBe('polite');
    expect(draw('Two', 'assertive')).toBe('assertive');
    expect(phone.said).toEqual([]);
  });

  it('is silent about a region that appears together with its text, so that one begins a moment later', () => {
    room.stands = true;
    expect(draw('The door is closed')).toBe('none');
    vi.runAllTimers();
    expect(draw('The door is closed')).toBe('polite');
  });
});

it('are all words of a text, also the bold ones, the numbers and those that lead somewhere', () => {
  const line: ReactNode = ['Ask ', 2, ' ', createElement('b', { key: 'b' }, ['grown-', 'ups']), null, false];
  expect(wordsOf(line)).toBe('Ask 2 grown-ups');
});

const SOURCE = resolve(import.meta.dirname, '../../src');
/** Somebody is at work there, and the line that is missing stands in that task. Whoever writes it deletes the one here. */
const WAITS: Record<string, string> = {};

it('is said in one way only: <Words accessibilityLiveRegion> for one text, <Live> for everything else', () => {
  const others = globSync('**/*.{ts,tsx}', { cwd: SOURCE })
    .filter((file) => !['ui/text/Words.tsx', 'ui/text/Live.tsx'].includes(file) && !(file in WAITS))
    .flatMap((file) => {
      const code = readFileSync(resolve(SOURCE, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      return [...code.matchAll(/accessibilityLiveRegion|aria-live/g)].flatMap(({ index }) => {
        const tag = [...code.slice(0, index).matchAll(/<([A-Z][\w.]*)\s/g)].at(-1)?.[1];
        return tag === 'Words' ? [] : [`${file}: <${tag}>`];
      });
    });
  expect(others, 'an iPhone says nothing there, and Android not always').toEqual([]);
});
