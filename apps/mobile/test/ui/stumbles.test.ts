import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stumble } from '../../src/nav/stumbles.ts';
import { codeOf, remember, STUMBLES, withoutDetails } from '../../src/nav/stumbles.ts';

const note = { where: 'garden', version: '1.0.0', at: 1 };
function shelf() {
  const kept = new Map<string, unknown>();
  return {
    kept,
    get: async <T>(key: string) => (kept.get(key) as T | undefined) ?? null,
    set: async (key: string, value: unknown) => void kept.set(key, value),
  };
}

describe('when something has gone wrong', () => {
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => void vi.restoreAllMocks());

  it('tells the console of the phone, without details', async () => {
    const error = new Error(
      "Calling the 'deleteValueWithKeyAsync' function has failed\n→ Caused by: A required entitlement isn't present.",
    );
    await remember(shelf(), error, { ...note, where: 'start' });
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^Stumble DRW6X in start: Error: Calling the "…" function has failed/),
    );
  });

  it('no numbers and no names are kept', () => {
    const text = withoutDetails('Cannot read "Emma" of undefined at 52.516274, 13.377704 (user \'papa\')');
    expect(text).toBe('Cannot read "…" of undefined at #, # (user "…")');
    expect(text).not.toMatch(/\d|Emma|papa/);
  });

  it('the same mistake has the same code, another one has another', () => {
    const one = codeOf(new TypeError('No creature "c17" at 4'));
    expect(one).toMatch(/^[BCDFGHJKMNPQRSTVWXYZ2-9]{5}$/);
    expect(codeOf(new TypeError('No creature "c99" at 12'))).toBe(one);
    expect(codeOf(new RangeError('No creature "c17" at 4'))).not.toBe(one);
    expect(codeOf('just a text')).toMatch(/^.{5}$/);
    expect(codeOf(undefined)).toMatch(/^.{5}$/);
  });

  it('the phone keeps the last ten, newest first', async () => {
    const local = shelf();
    for (let i = 0; i < 14; i++) await remember(local, new Error(`mistake ${'abcdefghijklmn'[i]}`), { ...note, at: i });
    const kept = local.kept.get(STUMBLES) as Stumble[];
    expect(kept).toHaveLength(10);
    expect(kept[0]).toMatchObject({ where: 'garden', what: 'Error: mistake n', at: 13 });
  });

  it('a broken storage does not make it worse', async () => {
    const broken = { get: () => Promise.reject(new Error('full')), set: () => Promise.reject(new Error('full')) };
    await expect(remember(broken, new Error('x'), note)).resolves.toBeUndefined();
    const odd = shelf();
    odd.kept.set(STUMBLES, 'not a list');
    await remember(odd, new Error('x'), note);
    expect(odd.kept.get(STUMBLES)).toHaveLength(1);
  });
});
