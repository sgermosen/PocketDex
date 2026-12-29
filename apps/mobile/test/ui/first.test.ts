import { describe, expect, it } from 'vitest';
import type { ScreenId } from '../../src/contracts/nav.ts';
import { firstScreen } from '../../src/nav/first.ts';
import type { Entry, Stack } from '../../src/nav/stack.ts';

const pile = (...ids: Array<ScreenId | [ScreenId, Partial<Entry>]>): Stack =>
  ids.map((one, i) => {
    const [id, more] = typeof one === 'string' ? [one, {}] : one;
    return { key: i + 1, id, params: undefined, sheet: false, grownUp: false, leaving: false, ...more };
  });
const first = (met: boolean, stack: Stack, hasWelcome = true): ScreenId | null =>
  firstScreen({ met, stack, hasWelcome });

describe('the first screen', () => {
  it('is the welcome for somebody new and the globe for everybody else', () => {
    expect(first(false, pile())).toBe('welcome');
    expect(first(true, pile())).toBe('globe');
  });

  it('is the globe in a build without a welcome, and stays what it is there', () => {
    expect(first(false, pile(), false)).toBe('globe');
    expect(first(false, pile('globe'), false)).toBeNull();
    expect(first(true, pile('globe', 'settings'), false)).toBeNull();
  });

  it('leaves the welcome alone until it is over', () => {
    expect(first(false, pile('welcome'))).toBeNull();
    expect(first(false, pile('welcome', 'joinFamily'))).toBeNull();
  });

  it('does not throw away what the welcome has opened at its end', () => {
    // the welcome navigates first and sets its flag afterwards: it is still on its way out
    expect(first(true, pile(['welcome', { leaving: true }], 'globe', 'handshake'))).toBeNull();
    expect(first(true, pile('globe', 'handshake'))).toBeNull();
    expect(first(true, pile('garden'))).toBeNull();
  });

  it('is the globe for somebody who signs in from inside of the welcome and has played before', () => {
    expect(first(true, pile('welcome'))).toBe('globe');
    expect(first(true, pile('welcome', ['account', { grownUp: true }]))).toBe('globe');
  });

  it('keeps the pages of the grown-ups open when they sign in from there', () => {
    expect(first(true, pile('globe', ['parents', { grownUp: true }], ['account', { grownUp: true }]))).toBeNull();
  });

  it('is the welcome again when the player was erased, whatever is open', () => {
    expect(first(false, pile('globe', ['parents', { grownUp: true }], ['account', { grownUp: true }]))).toBe('welcome');
  });
});
