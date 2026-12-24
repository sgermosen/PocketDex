import { describe, expect, it } from 'vitest';
import { codeFromLink, familyCode, inviteLink } from '../../src/nav/invite.ts';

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
});
