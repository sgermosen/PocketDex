import { readFileSync } from 'node:fs';
import type { CreateKidRequest, DeviceSession, FamilyInfo, MemberInfo } from '@game/core';
import { DEFAULT_AVATAR, FAMILY_CHAIRS, MINUTE, newProfile, nickname, ONBOARDED_FLAG } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it, vi } from 'vitest';
import { NetError } from '../../src/contracts/services.ts';
import type { GameStore } from '../../src/contracts/state.ts';
import { createAdding } from '../../src/features/pairing/adding.ts';
import { watchFor } from '../../src/features/pairing/arrival.ts';
import type { Guest, Who } from '../../src/features/pairing/pairing.ts';
import {
  arrived,
  childrenOf,
  faceOf,
  freeChairs,
  freeName,
  halves,
  hasFound,
  joinStep,
  lettersIn,
  newcomer,
  pairStep,
  phonesOf,
  randomLook,
  sameFace,
  sameLook,
  seated,
  spelt,
  strayLetter,
} from '../../src/features/pairing/pairing.ts';
import { createWayBack } from '../../src/features/pairing/way-back.ts';

const member = (playerId: string, role: MemberInfo['role'] = 'kid', more: Partial<MemberInfo> = {}): MemberInfo => ({
  playerId,
  role,
  nickname: 'Brave Lantern',
  ageBand: role === 'adult' ? 'adult' : 'kid',
  avatar: DEFAULT_AVATAR,
  level: 1,
  ...more,
});
const family = (...members: MemberInfo[]): FamilyInfo => ({ id: 'f', name: 'Lantern', members });
const phone = (id: string, playerId: string): DeviceSession => ({
  id,
  playerId,
  platform: 'android',
  trust: 'basic',
  createdAt: 0,
  lastDay: '2026-05-30',
  current: false,
});

describe('which page is right', () => {
  const home = family(member('mum', 'adult'), member('ada'));
  const guest: Who = { status: 'guest', role: null, problem: null, emailVerified: false, family: null };
  const adult: Who = { ...guest, status: 'signedIn', role: 'adult', emailVerified: true, family: home };
  const kid: Who = { ...guest, status: 'signedIn', role: 'kid', family: home };
  const ada = home.members[1]!;

  it.each<[string, Who, Guest | null, string]>([
    ['nobody has a table without an account', guest, null, 'account'],
    ['a child cannot bring anybody', kid, null, 'notHere'],
    ['also when somebody was chosen', kid, ada, 'notHere'],
    ['a child whose session is over', { ...kid, problem: 'expired' }, null, 'notHere'],
    ['the letter was not opened', { ...adult, emailVerified: false }, null, 'letter'],
    ['not even for a child that is there', { ...adult, emailVerified: false }, ada, 'letter'],
    [
      'nothing is known yet, so nobody speaks of a letter',
      { ...adult, emailVerified: false, family: null },
      null,
      'who',
    ],
    ['a session that is over comes first', { ...adult, emailVerified: false, problem: 'expired' }, ada, 'account'],
    ['a grown-up chooses', adult, null, 'who'],
    ['a child was chosen', adult, ada, 'code'],
    ['another grown-up was chosen', adult, 'grownUp', 'code'],
    ['two games that met change nothing', { ...adult, problem: 'importRefused' }, ada, 'code'],
  ])('on the phone that shows the code: %s', (_, who, chosen, step) => expect(pairStep(who, chosen)).toBe(step));

  it.each<[string, Who, 'child' | 'grownUp' | null, string]>([
    ['the first question', guest, null, 'who'],
    ['a child', guest, 'child', 'child'],
    ['a grown-up', guest, 'grownUp', 'grownUp'],
    ['the phone sits at a table already', kid, 'child', 'atTable'],
    ['the phone of a grown-up', adult, null, 'atTable'],
    ['a grown-up comes back with an address, not with a code', { ...adult, problem: 'expired' }, null, 'atTable'],
    ['a child comes back to its own chair without a question', { ...kid, problem: 'expired' }, null, 'child'],
  ])('on the phone that joins: %s', (_, who, answer, step) => expect(joinStep(who, answer)).toBe(step));

  it.each<[string, Who, string]>([
    ['a grown-up who has joined on the page of the account is welcome', adult, 'seated'],
    ['also with a game that was played before', { ...adult, problem: 'importRefused' }, 'seated'],
    ['a family that rests says so', { ...adult, problem: 'suspended' }, 'atTable'],
    ['a session that is over already', { ...adult, problem: 'expired' }, 'atTable'],
    // a child has heard its hello, and this page is gone
    ['a child', kid, 'atTable'],
  ])('when somebody without a chair has opened the page: %s', (_, who, step) =>
    expect(joinStep(who, 'grownUp', true)).toBe(step),
  );
});

describe('chairs', () => {
  it('counts grown-ups and children apart', () => {
    expect(freeChairs(null)).toEqual({ adults: FAMILY_CHAIRS.adult, kids: FAMILY_CHAIRS.kid });
    expect(freeChairs(family(member('mum', 'adult'), member('ada'), member('bo')))).toEqual({
      adults: FAMILY_CHAIRS.adult - 1,
      kids: FAMILY_CHAIRS.kid - 2,
    });
    const full = Array.from({ length: FAMILY_CHAIRS.kid + 1 }, (_, i) => member(`k${i}`));
    expect(freeChairs(family(...full)).kids).toBe(0);
  });

  it('finds the children, and whoever is new', () => {
    const [mum, dad, ada, bo] = [member('mum', 'adult'), member('dad', 'adult'), member('ada'), member('bo')];
    expect(childrenOf(family(mum, ada, bo))).toEqual([ada, bo]);
    expect(childrenOf(null)).toEqual([]);
    const before = new Set(['mum', 'ada']);
    expect(newcomer(before, family(mum, ada, dad), 'adult')).toBe(dad);
    // a child that came at the same moment is not the grown-up who was invited
    expect(newcomer(before, family(mum, ada, bo), 'adult')).toBeNull();
    expect(newcomer(before, null, 'adult')).toBeNull();
  });
});

describe('noticing an arrival', () => {
  const old = phone('1', 'ada');

  it('counts a phone of this child that was not there before', () => {
    const fresh = phone('2', 'ada');
    expect(arrived([old], [old, fresh], 'ada')).toBe(fresh);
    expect(arrived([], [fresh], 'ada')).toBe(fresh);
    expect(phonesOf([old, fresh, phone('3', 'bo')], 'ada')).toBe(2);
  });
  it('does not count the old phone, nor the phone of somebody else', () => {
    expect(arrived([old], [old], 'ada')).toBeNull();
    expect(arrived([old], [old, phone('2', 'bo')], 'ada')).toBeNull();
    // one was signed out while another one is still on its way
    expect(arrived([old, phone('2', 'ada')], [phone('2', 'ada')], 'ada')).toBeNull();
  });

  it('asks for the phones when a child is awaited', async () => {
    const ada = member('ada');
    const phones = vi.fn(async () => [old]);
    const refresh = vi.fn(async () => undefined);
    const arrival = watchFor(ada, { phones, refresh, family: () => null });
    await arrival.remember();
    expect(await arrival.look()).toBeNull();
    phones.mockResolvedValue([old, phone('2', 'ada')]);
    expect(await arrival.look()).toBe(ada);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('knows about somebody who came in at the last moment before it remembers everybody for the next code', async () => {
    const ada = member('ada');
    let phones = [old];
    const child = watchFor(ada, { phones: async () => phones, refresh: async () => undefined, family: () => null });
    // a phone that was there before the first code is no news
    expect(await child.remember()).toBeNull();
    expect(await child.remember()).toBeNull();
    phones = [old, phone('2', 'ada')];
    expect(await child.remember()).toBe(ada);
    // it was said, and the next one is another phone
    expect(await child.remember()).toBeNull();

    let now = family(member('mum', 'adult'));
    const dad = member('dad', 'adult');
    const grownUp = watchFor('grownUp', {
      phones: async () => [],
      refresh: async () => undefined,
      family: () => now,
    });
    expect(await grownUp.remember()).toBeNull();
    now = family(...now.members, dad);
    expect(await grownUp.remember()).toBe(dad);
    expect(await grownUp.look()).toBeNull();
  });

  it('forgets nobody when the network is gone for a moment', async () => {
    const ada = member('ada');
    const phones = vi.fn(async () => [old]);
    const arrival = watchFor(ada, { phones, refresh: async () => undefined, family: () => null });
    await arrival.remember();
    phones.mockRejectedValueOnce(new Error('no network'));
    await expect(arrival.remember()).rejects.toThrow('no network');
    phones.mockResolvedValue([old, phone('2', 'ada')]);
    expect(await arrival.remember()).toBe(ada);
  });

  it('asks for the people when a grown-up is awaited', async () => {
    let now = family(member('mum', 'adult'));
    const dad = member('dad', 'adult', { nickname: 'Quiet Teapot' });
    const arrival = watchFor('grownUp', {
      phones: async () => [],
      refresh: async () => undefined,
      family: () => now,
    });
    await arrival.remember();
    expect(await arrival.look()).toBeNull();
    now = family(...now.members, member('ada'), dad);
    expect(await arrival.look()).toBe(dad);
  });
});

describe('codes', () => {
  it('are read in two groups of four', () => {
    expect(halves('BCDF2345')).toEqual(['BCDF', '2345']);
    expect(spelt('BCDF2345')).toBe('B C D F, 2 3 4 5');
  });

  it.each([
    ['BCDF 2345', null],
    ['bcdf-2345', null],
    ['', null],
    ['BC0', '0'],
    ['bco', 'O'],
    ['BCDFI', 'I'],
    ['B1', '1'],
    ['BÑ', 'Ñ'],
    ['BC.', '.'],
  ])('says which letter of "%s" was misread', (typed, letter) => expect(strayLetter(typed)).toBe(letter));

  it.each([
    ['', 0],
    ['bcd', 3],
    ['BCDF 2345', 8],
    ['bcdf-2345', 8],
    [' BCDF  2345-', 8],
    ['BCDFG2345', 9],
  ])('counts the letters of "%s", and nothing else', (typed, count) => expect(lettersIn(typed)).toBe(count));
});

describe('a face for a child that is not here', () => {
  const seeds = Array.from({ length: 1_000 }, (_, i) => i * 7_919);

  it('never deals out something that has a reason', () => {
    for (const seed of seeds) {
      const look = randomLook(seed, 'kid');
      expect(look.aid).toBe('none');
      expect(['bald', 'headscarf']).not.toContain(look.hair);
    }
  });
  it('knows children of every colour, and everything that can grow on a head', () => {
    const looks = seeds.map((seed) => randomLook(seed, 'kid'));
    expect(new Set(looks.map((one) => one.skin)).size).toBeGreaterThanOrEqual(6);
    // also the one with which everybody begins: a roll alone would never give it
    expect(looks.some((one) => one.hair === DEFAULT_AVATAR.hair)).toBe(true);
    expect(looks.some((one) => one.color === DEFAULT_AVATAR.color)).toBe(true);
  });
  it('grows with the age and stays the same as long as nobody rolls', () => {
    expect(randomLook(1, 'little').body).toBe('small');
    expect(randomLook(1, 'tween').body).toBe('medium');
    expect(randomLook(5, 'kid')).toEqual(randomLook(5, 'kid'));
  });
  it('offers a name that nobody at the table has', () => {
    const seed = 42;
    const taken = new Set([nickname(seed), nickname(seed + 1)]);
    expect(taken).not.toContain(freeName(seed, taken));
    expect(freeName(seed, new Set())).toBe(nickname(seed));
  });
});

describe('who was here before', () => {
  type Now = Parameters<typeof faceOf>[0];
  const player = (more: Partial<GameStore['player']> = {}) =>
    ({
      guest: true,
      profile: { ...newProfile(), nickname: 'Brave Lantern' },
      flags: {},
      creatures: {},
      stats: { meters: 0 },
      ...more,
    }) as unknown as GameStore['player'];
  const playing = (more?: Partial<GameStore['player']>): Now => ({ phase: 'playing', player: player(more) });
  const met = { [ONBOARDED_FLAG]: 1 };

  it('is somebody who has chosen a face', () => {
    expect(faceOf(playing({ flags: met }))).toEqual({ nickname: 'Brave Lantern', avatar: DEFAULT_AVATAR });
    const curly = { ...DEFAULT_AVATAR, hair: 'curly' as const };
    expect(faceOf(playing({ profile: { ...newProfile(), avatar: curly } }))?.avatar).toEqual(curly);
  });
  it('is nobody on a fresh phone, or on the phone of a child of this family', () => {
    expect(faceOf(playing())).toBeNull();
    expect(faceOf({ ...playing({ flags: met }), phase: 'new' })).toBeNull();
    expect(faceOf(playing({ flags: met, guest: false }))).toBeNull();
  });
  it('knows two faces apart', () => {
    const one = { nickname: 'Brave Lantern', avatar: DEFAULT_AVATAR };
    expect(sameFace(one, { ...one, avatar: { ...DEFAULT_AVATAR } })).toBe(true);
    expect(sameFace(one, { ...one, nickname: 'Quiet Teapot' })).toBe(false);
    expect(sameLook(DEFAULT_AVATAR, { ...DEFAULT_AVATAR, aid: 'glasses' })).toBe(false);
  });
  it('is greeted with the name at the table, also when the connection broke right after the code', () => {
    const guest = player({ profile: { ...newProfile(), nickname: 'Brave Lantern' } });
    const ada = member('ada', 'kid', { nickname: 'Quiet Teapot' });
    const home = { family: family(member('mum', 'adult'), ada), playerId: 'ada' };
    expect(seated(guest, home).nickname).toBe('Quiet Teapot');
    // the player of the table is here
    expect(seated({ ...guest, guest: false }, home).nickname).toBe('Brave Lantern');
    expect(seated(guest, { family: null, playerId: 'ada' }).nickname).toBe('Brave Lantern');
  });
  it('has something to bring along after the first friend or the first steps', () => {
    expect(hasFound(playing())).toBe(false);
    expect(hasFound(playing({ stats: { meters: 12 } as GameStore['player']['stats'] }))).toBe(true);
    expect(hasFound(playing({ creatures: { a: {} } as unknown as GameStore['player']['creatures'] }))).toBe(true);
    expect(hasFound(playing({ guest: false, stats: { meters: 12 } as GameStore['player']['stats'] }))).toBe(false);
  });
});

describe('adding a child', () => {
  const kid: CreateKidRequest = {
    nickname: 'Brave Lantern',
    ageBand: 'kid',
    avatar: DEFAULT_AVATAR,
    consentVersion: '2026-12-24',
  };
  const lost = new NetError('timeout', 'nobody answers', 0);
  function setUp(there: MemberInfo[] = []) {
    const table = [...there];
    const post = vi.fn(async (_: CreateKidRequest) => {
      const child = member('new');
      table.push(child);
      return child;
    });
    const seen = { children: [...there] };
    const refresh = vi.fn(async () => void (seen.children = [...table]));
    return { table, post, refresh, adding: createAdding({ post, refresh, children: () => seen.children }) };
  }

  it('asks once when everything is fine', async () => {
    const { post, refresh, adding } = setUp();
    expect((await adding.add(kid)).playerId).toBe('new');
    expect(post).toHaveBeenCalledExactlyOnceWith(kid);
    expect(refresh).not.toHaveBeenCalled();
    expect(adding.isUnsure()).toBe(false);
  });

  it('finds the child when only the answer got lost', async () => {
    // an older child with the same name and face is somebody else
    const { table, post, adding } = setUp([member('older')]);
    post.mockImplementationOnce(async () => {
      table.push(member('new'));
      throw lost;
    });
    expect((await adding.add(kid)).playerId).toBe('new');
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('looks first when somebody tries again after a break', async () => {
    const { table, post, refresh, adding } = setUp();
    post.mockImplementationOnce(async () => {
      table.push(member('new'));
      throw lost;
    });
    refresh.mockRejectedValueOnce(lost);
    await expect(adding.add(kid)).rejects.toBe(lost);
    expect(adding.isUnsure()).toBe(true);
    // still no connection: nobody asks for a second child as long as we do not know about the first one
    refresh.mockRejectedValueOnce(lost);
    await expect(adding.add(kid)).rejects.toBe(lost);
    expect(post).toHaveBeenCalledTimes(1);

    expect((await adding.add(kid)).playerId).toBe('new');
    expect(post).toHaveBeenCalledTimes(1);
    expect(adding.isUnsure()).toBe(false);
  });

  it('asks again when the first question never arrived', async () => {
    const { post, adding } = setUp();
    post.mockRejectedValueOnce(lost);
    await expect(adding.add(kid)).rejects.toBe(lost);
    expect(adding.isUnsure()).toBe(false);
    expect((await adding.add(kid)).playerId).toBe('new');
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('takes a no for a no', async () => {
    const { post, refresh, adding } = setUp();
    const full = new NetError('familyFull', 'no chair', 409);
    post.mockRejectedValueOnce(full);
    await expect(adding.add(kid)).rejects.toBe(full);
    expect(refresh).not.toHaveBeenCalled();
    expect(adding.isUnsure()).toBe(false);
  });
});

describe('the way back from our letter', () => {
  function setUp() {
    type Session = { emailVerified: boolean; role: MemberInfo['role'] | null };
    const listeners = new Set<(session: Session) => void>();
    const phone = { now: 1_000_000, inside: false };
    const lead = vi.fn();
    const wayBack = createWayBack({
      follow(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      now: () => phone.now,
      inside: () => phone.inside,
      lead,
    });
    const hear = (emailVerified: boolean, role: Session['role'] = 'adult'): void => {
      for (const listener of [...listeners]) listener({ emailVerified, role });
    };
    return { listeners, phone, lead, wayBack, hear };
  }

  it('leads whoever stands outside of the rooms by now, and only once', () => {
    const { listeners, lead, wayBack, hear } = setUp();
    wayBack.wait();
    // the page is seen again and again while somebody looks for the letter
    wayBack.wait();
    hear(false);
    expect(lead).not.toHaveBeenCalled();
    hear(true);
    hear(true);
    expect(lead).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
  });

  it('does not ask a child that has taken a chair on this phone: the server calls everybody without an address confirmed', () => {
    const { lead, wayBack, hear } = setUp();
    wayBack.wait();
    hear(true, 'kid');
    hear(true, null);
    expect(lead).not.toHaveBeenCalled();
  });

  it('is silent where the next page comes by itself', () => {
    const { phone, lead, wayBack, hear } = setUp();
    phone.inside = true;
    wayBack.wait();
    hear(true);
    expect(lead).not.toHaveBeenCalled();
  });

  it('asks nobody on another evening, and counts from the last time that somebody saw the page', () => {
    const { phone, lead, wayBack, hear } = setUp();
    wayBack.wait();
    phone.now += 31 * MINUTE;
    hear(true);
    expect(lead).not.toHaveBeenCalled();

    wayBack.wait();
    phone.now += 20 * MINUTE;
    wayBack.wait();
    phone.now += 20 * MINUTE;
    hear(true);
    expect(lead).toHaveBeenCalledTimes(1);
  });
});

describe('the two answers below the consent', () => {
  it.each(['en', 'es'] as const)('are called as the text for the lawyers calls them (%s)', (language) => {
    const text = readFileSync(
      new URL(`../../../../docs/legal/${language}/parental-consent.md`, import.meta.url),
      'utf8',
    );
    const buttons = /^(?:Buttons|Botones): \*\*(.+?)\*\* · \*\*(.+?)\*\*/m.exec(text);
    const t = createTranslator(language);
    expect([t('pairing.child.agree'), t('pairing.child.notNow')]).toEqual(buttons?.slice(1));
  });
});
