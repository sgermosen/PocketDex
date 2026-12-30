import { DAY, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import { codeFromLink, familyCode, inviteLink, startedWith } from '../../src/nav/invite.ts';

describe('invitations into a family', () => {
  it('come back out of their own link', () => {
    expect(inviteLink('7KQ2M9XW')).toBe('mirabrilla://join?code=7KQ2M9XW');
    expect(codeFromLink(inviteLink('7KQ2M9XW'))).toBe('7KQ2M9XW');
    expect(codeFromLink(' mirabrilla:///join/?code=7kq2-m9xw ')).toBe('7KQ2M9XW');
  });

  it('can be typed as people type', () => {
    expect(familyCode(' 7kq2 m9xw ')).toBe('7KQ2M9XW');
    expect(familyCode('7KQ2-M9XW')).toBe('7KQ2M9XW');
  });

  it('are nothing else than a code: every other text is ignored', () => {
    for (const text of [
      '',
      'https://example.com/join?code=7KQ2M9XW',
      'mirabrilla://parents',
      'mirabrilla://join',
      'mirabrilla://join?code=',
      'mirabrilla://join?code=7KQ2M9XW&screen=parents',
      'mirabrilla://join?code=7KQ2M9X',
      'mirabrilla://join?code=7KQ2M9XA',
      'mirabrilla://join?code=%3Cscript%3E',
      'mirabrilla://join?code=7KQ2M9XW#x',
      `mirabrilla://join?code=${'K'.repeat(5000)}`,
      'xmirabrilla://join?code=7KQ2M9XW',
    ])
      expect(codeFromLink(text), text.slice(0, 60)).toBeNull();
  });

  it('never contain letters that are mistaken for others', () => {
    for (const letter of 'AEIOU01') expect(familyCode(`7KQ2M9X${letter}`), letter).toBeNull();
  });

  it('ask again while they are alive, and never when an old one comes back out of the list of the last apps', async () => {
    const kept = new Map<string, unknown>();
    const local = {
      get: async <T>(key: string) => (kept.get(key) as T) ?? null,
      set: async (key: string, value: unknown) => void kept.set(key, value),
    };
    const start = (code: string, now: number) => startedWith(inviteLink(code), local, now);
    const at = 1_780_000_000_000;
    expect(await startedWith(null, local, at)).toBeNull();
    expect(await startedWith('https://example.com', local, at)).toBeNull();
    expect(await start('7KQ2M9XW', at)).toBe('7KQ2M9XW');
    // the grown-up was not in the room and holds the camera in front of it once more
    expect(await start('7KQ2M9XW', at + 9 * MINUTE)).toBe('7KQ2M9XW');
    expect(await start('7KQ2M9XW', at + 10 * MINUTE)).toBeNull();
    expect(await start('7KQ2M9XW', at + 3 * DAY)).toBeNull();
    expect(await start('BCDFGHJK', at + 3 * DAY)).toBe('BCDFGHJK');
  });
});
