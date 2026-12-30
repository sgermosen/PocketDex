import type { DeviceSession, FamilyInfo, MemberInfo } from '@game/core';
import { DAY, DEFAULT_AVATAR, isNickname, nickname, PASSWORD_LENGTH } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { Inside, Trail, Who } from '../../src/features/account/account.ts';
import {
  agreement,
  asFile,
  backward,
  dayOf,
  emailLooksRight,
  familyName,
  farewellText,
  lastDayFrom,
  onScreen,
  onward,
  otherName,
  page,
  passwordNote,
  phonesOf,
  whatChanged,
  whose,
  yearOk,
} from '../../src/features/account/account.ts';
import { boxesIn, leadsTo, plain } from '../../src/ui/text/legal.ts';

const NOW = Date.parse('2026-12-30T10:00:00Z');
const member = (playerId: string, role: MemberInfo['role'] = 'adult'): MemberInfo => ({
  playerId,
  role,
  nickname: 'Brave Lantern',
  ageBand: role === 'adult' ? 'adult' : 'kid',
  avatar: DEFAULT_AVATAR,
  level: 1,
});
const family = (...members: MemberInfo[]): FamilyInfo => ({ id: 'f', name: 'Lantern', members });

describe('which page is right', () => {
  const guest: Who = {
    status: 'guest',
    role: null,
    problem: null,
    emailVerified: false,
    family: null,
    deleteAfter: null,
  };
  const home = family(member('mum'), member('child', 'kid'));
  const adult: Who = { ...guest, status: 'signedIn', role: 'adult', emailVerified: true, family: home };
  const kid: Who = { ...guest, status: 'signedIn', role: 'kid', family: home };
  const fresh: Who = { ...adult, emailVerified: false };
  /** The answer to "who am I" is still on its way. */
  const unknown: Who = { ...fresh, family: null };

  it.each([
    ['a guest looks around', guest, undefined, 'choose'],
    ['a guest makes an account', guest, 'register', 'register'],
    ['a guest signs in', guest, 'login', 'login'],
    ['a guest has nothing to manage', guest, 'manage', 'choose'],
    ['the letter was not opened yet', fresh, undefined, 'letter'],
    ['also right after registering', fresh, 'register', 'letter'],
    ['but the way out does not wait for a letter', fresh, 'manage', 'manage'],
    ['nor does the way back', { ...fresh, deleteAfter: NOW }, undefined, 'manage'],
    ['nor a pause', { ...fresh, problem: 'suspended' }, undefined, 'manage'],
    ['nobody hears of a letter before the server has said who has signed in', unknown, 'login', 'arriving'],
    ['not even after a start of the app without a network', unknown, undefined, 'arriving'],
    ['but whoever has just made an account knows that there is one', unknown, 'register', 'letter'],
    ['and the pause of an account is known already', { ...unknown, problem: 'suspended' }, 'login', 'manage'],
    ['a child waits for no letter', { ...kid, family: null }, undefined, 'child'],
    ['a grown-up with an account', adult, undefined, 'manage'],
    ['a grown-up who has just signed in', adult, 'login', 'manage'],
    ['a pause still shows the account', { ...adult, problem: 'suspended' }, undefined, 'manage'],
    ['two games that met change nothing', { ...adult, problem: 'importRefused' }, undefined, 'manage'],
    ['the phone of a child', kid, undefined, 'child'],
    ['whatever the child wants to open', kid, 'manage', 'child'],
    ['the phone of a child during a pause', { ...kid, problem: 'suspended' }, undefined, 'child'],
    ['a session that is over', { ...adult, problem: 'expired' }, undefined, 'again'],
    ['and signing in again', { ...adult, problem: 'expired' }, 'login', 'login'],
    ['nobody makes a second account on top of it', { ...adult, problem: 'expired' }, 'register', 'again'],
    ['a child has no password', { ...kid, problem: 'expired' }, 'login', 'again'],
    [
      'the letter, for somebody who has asked for the deletion as well',
      { ...fresh, deleteAfter: NOW },
      'letter',
      'letter',
    ],
    ['no letter when the address is confirmed', adult, 'letter', 'manage'],
    ['no letter for a child', kid, 'letter', 'child'],
  ] as const)('%s', (_, who, step, expected) => {
    expect(page(who as Who, step)).toBe(expected);
  });

  /** Goes back until the screen is left, and names every page that is seen on the way. */
  function wayOut(who: Who, trail: Trail): string[] {
    const seen: string[] = [];
    for (let now = backward(who, trail); now; now = backward(who, now)) seen.push(page(who, now.at(-1)));
    return seen;
  }
  it('"back" shows another page every time, or leaves', () => {
    expect(wayOut(guest, [undefined, 'login', 'register'])).toEqual(['login', 'choose']);
    // the account is there now: what led to it is no way back
    expect(wayOut(fresh, [undefined, 'login', 'register'])).toEqual([]);
    expect(wayOut(adult, [undefined, 'login'])).toEqual([]);
    expect(wayOut(fresh, ['register', 'manage'])).toEqual(['letter']);
    expect(wayOut(adult, ['register', 'manage'])).toEqual([]);
    expect(wayOut({ ...adult, problem: 'expired' }, [undefined, 'login'])).toEqual(['again']);
  });

  it('going between the letter and the account does not make the way out longer', () => {
    let trail: Trail = ['register'];
    for (let i = 0; i < 3; i++) trail = onward(fresh, onward(fresh, trail, 'manage'), 'letter');
    expect(page(fresh, trail.at(-1))).toBe('letter');
    expect(wayOut(fresh, trail)).toEqual([]);
    // opened with "manage", the letter lies behind the account and not before it
    expect(wayOut(fresh, onward(fresh, ['manage'], 'letter'))).toEqual(['manage']);
  });
});

describe('the page that lies on the account', () => {
  const leave = (who: string): Inside => ({ page: 'leave', who });
  const child = member('child', 'kid');
  const mum = { family: family(member('mum'), member('dad'), child), playerId: 'mum', deleteAfter: null };

  it('is about a child of this family, or about whoever holds this phone', () => {
    expect(whose(leave('child'), mum)).toEqual({ kid: child });
    expect(whose({ page: 'figure', who: 'child' }, mum)).toEqual({ kid: child });
    expect(whose(leave('mum'), mum)).toEqual({});
    expect(whose(null, mum)).toBeNull();
  });

  it.each([
    ['somebody else has signed in with the new password', leave('mum'), { ...mum, playerId: 'dad' }],
    ['also somebody of another family', leave('child'), { ...mum, playerId: 'x', family: family(member('x')) }],
    ['the child was deleted on another phone', leave('child'), { ...mum, family: family(member('mum')) }],
    ['the 14 days run already', leave('mum'), { ...mum, deleteAfter: NOW }],
    ['nobody deletes another grown-up', leave('dad'), mum],
    ['this phone has left the family', leave('mum'), { family: null, playerId: null, deleteAfter: null }],
  ])('closes: %s', (_, inside, session) => {
    expect(whose(inside, session)).toBeNull();
  });

  const adult: Who = { ...mum, status: 'signedIn', role: 'adult', problem: null, emailVerified: true };
  const over: Who = { ...adult, problem: 'expired' };
  /** What stands on the screen, and what "back" shows after that. */
  const seen = (who: Who, trail: Trail, more: Parameters<typeof onScreen>[2]): [string, string | null] => {
    const shown = onScreen(who, trail, more);
    const before = backward(who, shown);
    return [page(who, shown.at(-1)), before && page(who, before.at(-1))];
  };

  it('waits behind the login, and nobody explains to somebody with a new password why this phone is signed out', () => {
    const inside = leave('child');
    expect(seen(over, [undefined], { inside, letter: true })).toEqual(['login', null]);
    expect(seen(adult, [undefined], { inside, letter: true })).toEqual(['manage', null]);
    // the way that they have come before is no way back: every touch on "back" does something
    expect(seen(over, [undefined, 'login'], { inside, letter: true })).toEqual(['login', null]);
    // the new password has confirmed the address, but this phone has not heard of it yet
    expect(seen({ ...adult, emailVerified: false }, ['login'], { inside, letter: true })).toEqual(['manage', null]);
  });

  it('explains it to everybody else, and they come back to their page as well', () => {
    const inside = leave('child');
    expect(seen(over, [undefined], { inside, letter: false })).toEqual(['again', null]);
    expect(seen(over, [undefined, 'login'], { inside, letter: false })).toEqual(['login', 'again']);
    expect(seen(adult, [undefined, 'login'], { inside, letter: false })).toEqual(['manage', null]);
  });

  it('never brings a child to the login', () => {
    expect(seen({ ...over, role: 'kid' }, [undefined], { inside: null, letter: true })).toEqual(['again', null]);
  });
});

describe('what people type', () => {
  it('takes every year in which somebody can be born, and says nothing about the age', () => {
    for (const year of ['1907', '1985', '2008', '2020', '2026', ' 1970 ']) expect(yearOk(year, NOW), year).toBe(true);
    for (const year of ['', '85', '1906', '2027', '20a0', '19855']) expect(yearOk(year, NOW), year).toBe(false);
  });

  it('counts how many signs are missing, and asks for nothing else', () => {
    expect(passwordNote('')).toBe(PASSWORD_LENGTH.min);
    expect(passwordNote('lantern')).toBe(PASSWORD_LENGTH.min - 7);
    expect(passwordNote('three little lanterns')).toBe(0);
  });

  it('sees when half of an address is missing', () => {
    for (const good of ['a@b.co', ' name@example.com ', 'first.last+game@mail.example.org', 'niña@correo.es'])
      expect(emailLooksRight(good), good).toBe(true);
    for (const bad of [
      '',
      'name',
      'name@',
      'name@example',
      '@example.com',
      'name@example.',
      'na me@example.com',
      'a@@b.co',
    ])
      expect(emailLooksRight(bad), bad).toBe(false);
  });

  it('keeps the name of a family as the server would', () => {
    expect(familyName('  The   Lanterns ')).toBe('The Lanterns');
    expect(familyName('Los Ñandúes & Co. 7 🏮')).toBe('Los Ñandúes & Co. 7 🏮');
    for (const no of ['', '   ', '<b>', 'a/b', 'x'.repeat(31)]) expect(familyName(no), no).toBeNull();
  });

  it.each(['en', 'es'] as const)('puts both texts into one sentence with one empty box (%s)', (language) => {
    const blocks = agreement(createTranslator(language));
    expect(boxesIn(blocks)).toBe(1);
    expect(leadsTo(blocks[0]!).map((word) => word.document)).toEqual(['terms-of-use', 'privacy-notice']);
    const [block] = blocks;
    const sentence = block?.kind === 'list' ? plain(block.items[0]!) : '';
    expect(sentence).toBe(
      language === 'en'
        ? 'I have read the terms of use and the privacy notice.'
        : 'Leí las condiciones de uso y el aviso de privacidad.',
    );
  });
});

describe('the phones of the family', () => {
  const phone = (id: string, playerId: string, more: Partial<DeviceSession> = {}): DeviceSession => ({
    id,
    playerId,
    platform: 'ios',
    trust: 'basic',
    createdAt: 0,
    lastDay: '2026-12-01',
    current: false,
    ...more,
  });

  it('are sorted by person, this phone before all others', () => {
    const sessions = [
      phone('old', 'dad', { lastDay: '2026-11-01' }),
      phone('kid', 'kid', { lastDay: '2026-12-29' }),
      phone('mum', 'mum'),
      phone('new', 'dad', { lastDay: '2026-12-28' }),
      phone('this', 'dad', { lastDay: '2026-10-01', current: true }),
      phone('gone', 'somebody else'),
    ];
    const people = phonesOf(sessions, [member('mum'), member('dad'), member('kid', 'kid'), member('baby', 'kid')]);
    expect(people.map((one) => [one.member.playerId, one.phones.map((p) => p.id)])).toEqual([
      ['dad', ['this', 'new', 'old']],
      ['mum', ['mum']],
      ['kid', ['kid']],
    ]);
  });

  it('are nobody’s as long as nothing is known', () => {
    expect(phonesOf([], [member('mum')])).toEqual([]);
  });
});

describe('leaving', () => {
  it('takes the whole family along only when no other grown-up is there', () => {
    expect(farewellText(family(member('me'), member('kid', 'kid')), 'me')).toBe('family');
    expect(farewellText(family(member('me'), member('dad'), member('kid', 'kid')), 'me')).toBe('me');
    expect(farewellText(null, 'me')).toBe('family');
  });

  it('names the day in 14 days, as this phone counts days', () => {
    expect(lastDayFrom({ now: NOW, tz: 0 })).toBe('2027-01-13');
    expect(lastDayFrom({ now: Date.parse('2026-12-30T23:30:00Z'), tz: 60 })).toBe('2027-01-14');
    expect(dayOf(NOW + 14 * DAY, 0)).toBe('2027-01-13');
  });

  it('gives people a file that they can read', () => {
    const text = new TextDecoder().decode(asFile({ family: { name: 'Ñandú' } }));
    expect(JSON.parse(text)).toEqual({ family: { name: 'Ñandú' } });
    expect(text.split('\n').length).toBeGreaterThan(3);
  });
});

describe('the names of the buttons', () => {
  /** docs/legal/<language>/delete-your-account.md, "In the app", sends people along these words. */
  it.each([
    ['en', 'Account', 'Delete', 'Keep my account'],
    ['es', 'Cuenta', 'Borrar', 'Conservar mi cuenta'],
  ] as const)('are those of the legal text (%s)', (language, title, remove, keep) => {
    const t = createTranslator(language);
    expect(t('account.title')).toBe(title);
    expect(t('account.manage.delete')).toBe(remove);
    expect(t('account.leave.button')).toBe(remove);
    expect(t('account.manage.keep')).toBe(keep);
  });
});

describe('the name and the figure of a child', () => {
  const kid = member('child', 'kid');

  it('sends only what is different, so that nothing is undone that the child has chosen meanwhile', () => {
    expect(whatChanged(kid, { nickname: kid.nickname, avatar: { ...kid.avatar } })).toBeNull();
    expect(whatChanged(kid, { nickname: 'Swift Otter', avatar: kid.avatar })).toEqual({ nickname: 'Swift Otter' });
    const avatar = { ...kid.avatar, hair: 'braids' } as const;
    expect(whatChanged(kid, { nickname: kid.nickname, avatar })).toEqual({ avatar });
    expect(whatChanged(kid, { nickname: 'Swift Otter', avatar })).toEqual({ nickname: 'Swift Otter', avatar });
  });

  it('throws a name that nobody at the table has', () => {
    const taken = [0, 1, 2].map(nickname);
    for (const seed of [0, 1, 2]) {
      const thrown = otherName(taken, seed);
      expect(taken).not.toContain(thrown);
      expect(isNickname(thrown)).toBe(true);
    }
  });
});
