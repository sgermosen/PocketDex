/** The kitchen table: who sits where, how large the names are, and what lies in the jar. */
import { content } from '@game/content';
import type { FamilyInfo, MemberInfo } from '@game/core';
import {
  DEFAULT_AVATAR,
  execute,
  FAMILY_CHAIRS,
  familyQuest,
  NICKNAME_FIRST,
  NICKNAME_SECOND,
  newPlayer,
  targetOf,
} from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { Seat } from '../../src/features/family/table.ts';
import {
  CHAIR_ABOVE,
  emptyChairs,
  inLines,
  jarOf,
  jarSize,
  layTable,
  NAME_OVER,
  nameCards,
  PIECES,
  piecesIn,
  seats,
  sittingAt,
  tableState,
} from '../../src/features/family/table.ts';

const member = (playerId: string, role: MemberInfo['role'] = 'kid', nickname = 'Brave Lantern'): MemberInfo => ({
  playerId,
  role,
  nickname,
  ageBand: role === 'adult' ? 'adult' : 'kid',
  avatar: DEFAULT_AVATAR,
  level: 3,
  lastDay: '2026-05-01',
});
const familyOf = (...members: MemberInfo[]): FamilyInfo => ({ id: 'f1', name: 'Cosy Kettle', members });

describe('the state of the table', () => {
  const family = familyOf(member('ada', 'adult'));
  it.each([
    ['guest', { status: 'guest', problem: null, family: null }],
    ['family', { status: 'signedIn', problem: null, family }],
    ['loading', { status: 'signedIn', problem: null, family: null }],
    ['away', { status: 'signedIn', problem: 'expired', family }],
    ['away', { status: 'signedIn', problem: 'expired', family: null }],
    ['paused', { status: 'signedIn', problem: 'suspended', family }],
    // the family is there, only the walks of the guest before were not taken over
    ['family', { status: 'signedIn', problem: 'importRefused', family }],
  ] as const)('is "%s"', (state, session) => {
    expect(tableState(session)).toBe(state);
  });

  it('has empty chairs only while nobody can know who sits there', () => {
    expect((['guest', 'loading', 'family', 'away', 'paused'] as const).map(emptyChairs)).toEqual([3, 3, 0, 0, 0]);
  });
});

describe('the people', () => {
  const family = familyOf(
    member('kid-1'),
    member('dad', 'adult'),
    member('me'),
    member('mum', 'adult'),
    member('kid-2'),
  );
  it('sit in the order me, grown-ups, children, as the server lists them', () => {
    expect(sittingAt(family, 'me', DEFAULT_AVATAR).map(({ id }) => id)).toEqual(['me', 'dad', 'mum', 'kid-1', 'kid-2']);
    expect(sittingAt(family, 'mum', DEFAULT_AVATAR).map(({ id }) => id)).toEqual([
      'mum',
      'dad',
      'kid-1',
      'me',
      'kid-2',
    ]);
  });
  it('are a name and a face, and nothing that somebody could compare', () => {
    for (const one of sittingAt(family, 'me', DEFAULT_AVATAR))
      expect(Object.keys(one).sort()).toEqual(['avatar', 'id', 'nickname']);
  });
  it('are only me without a family, with the face that I have now', () => {
    const avatar = { ...DEFAULT_AVATAR, color: '#123456' };
    expect(sittingAt(null, null, avatar)).toEqual([{ id: 'me', nickname: null, avatar }]);
    expect(sittingAt(familyOf(member('me')), 'me', avatar)).toEqual([{ id: 'me', nickname: null, avatar }]);
  });
});

/** The table comes four points closer to the edges than that. */
const WIDTHS = [
  ['320', 312],
  ['390', 382],
  ['820', 560],
] as const;
const EVERYBODY = FAMILY_CHAIRS.adult + FAMILY_CHAIRS.kid;
const COUNTS = Array.from({ length: EVERYBODY }, (_, i) => i + 1);
const apart = (a: Seat, b: Seat): number => Math.hypot(a.x - b.x, a.y - b.y);

describe.each(WIDTHS)('a table on a phone of %s points', (_, width) => {
  it.each([1, 1.5, 3])('has room for one to twelve with letters of %s', (fontScale) => {
    for (const count of COUNTS) {
      const names = nameCards(['Whistling Hedgehog', 'Brave Lantern'], count, width, fontScale);
      const { seats: all, jar, height, top } = layTable(count, width, names);
      expect(all).toHaveLength(count);
      const size = all[0]!.size;
      const boxes = all.map((seat) => ({
        left: seat.x - Math.max(size, names.width) / 2,
        right: seat.x + Math.max(size, names.width) / 2,
        top: seat.y - size / 2 - CHAIR_ABOVE,
        bottom: seat.y + size / 2 - NAME_OVER + names.height,
      }));
      const glass = jarSize(count, width);
      const everything = [
        ...boxes,
        {
          left: jar.x - glass.width / 2,
          right: jar.x + glass.width / 2,
          top: jar.y - glass.height / 2,
          bottom: jar.y + glass.height / 2,
        },
      ];
      for (const [i, one] of everything.entries()) {
        const where = `${count} people, number ${i + 1}`;
        expect(one.left, where).toBeGreaterThanOrEqual(-0.5);
        expect(one.right, where).toBeLessThanOrEqual(width + 0.5);
        expect(one.top, where).toBeGreaterThanOrEqual(-0.5);
        expect(one.bottom, where).toBeLessThanOrEqual(height + 0.5);
        for (const other of everything.slice(i + 1)) {
          const free = Math.max(
            other.left - one.right,
            one.left - other.right,
            other.top - one.bottom,
            one.top - other.bottom,
          );
          expect(free, `${where} touches somebody`).toBeGreaterThanOrEqual(1);
        }
      }
      expect(top.width).toBeGreaterThan(glass.width);
    }
  });

  it('keeps faces apart also when nobody has a name', () => {
    for (const count of COUNTS) {
      const all = seats(count, width, layTable(count, width, { width: 0, height: 0 }).height);
      for (const [i, one] of all.entries())
        for (const other of all.slice(i + 1)) expect(apart(one, other)).toBeGreaterThan(one.size);
    }
  });

  it('puts me at the front in the middle, and goes round clockwise', () => {
    for (const count of COUNTS) {
      const { seats: all, height } = layTable(count, width, nameCards(['Brave Lantern'], count, width, 1));
      const [me, ...others] = all;
      expect(me!.x).toBe(width / 2);
      for (const one of others) expect(one.y).toBeLessThan(me!.y);
      // the left side from the front to the back, then the right side from the back to the front
      const turn = others.map(({ x, y }) => Math.atan2(width / 2 - x, y - height / 2));
      const round = turn.map((angle) => (angle < 0 ? angle + 2 * Math.PI : angle));
      expect(round).toEqual([...round].sort((a, b) => a - b));
    }
  });
});

describe('the faces', () => {
  it('are large for up to six and smaller for up to twelve', () => {
    expect(COUNTS.map((count) => seats(count, 312, 700)[0]!.size)).toEqual([
      ...Array(6).fill(72),
      ...Array(6).fill(52),
    ]);
  });
  it('are nobody at an empty table', () => {
    expect(seats(0, 312, 400)).toEqual([]);
  });
});

describe('the names', () => {
  const pairs = NICKNAME_FIRST.flatMap((first) => NICKNAME_SECOND.map((second) => `${first} ${second}`));
  it.each(['en', 'es'] as const)('keep every word whole on the smallest phone, in %s', (language) => {
    const t = createTranslator(language);
    for (const pair of pairs) {
      const name = t.nickname(pair);
      for (const count of [2, 4, 5, 12]) {
        const card = nameCards([name], count, 312, 1);
        const longest = Math.max(...name.split(' ').map((word) => word.length));
        expect(longest * card.letters * 0.6, name).toBeLessThanOrEqual(card.width);
        expect(card.letters, name).toBeGreaterThanOrEqual(11.5);
      }
    }
  });
  it('grow with the letters of the phone while there is room, and never above one and a half', () => {
    const letters = (scale: number) => nameCards(['Brave Kite'], 4, 382, scale).letters;
    expect(letters(0.8)).toBe(15);
    expect(letters(1.2)).toBe(18);
    expect(letters(2)).toBe(letters(1.5));
    expect(letters(1.5)).toBeGreaterThan(20);
  });
  it('break in the middle when they are too long, and only then', () => {
    const card = { width: 123, height: 46, letters: 15 };
    expect(inLines('Fideo Plateado', card)).toBe('Fideo Plateado');
    expect(inLines('Helecho Saltarín', card)).toBe('Helecho\nSaltarín');
    // few letters, but wide ones
    expect(inLines('Nube Amable', { ...card, width: 106 })).toBe('Nube\nAmable');
    expect(inLines('Merry Kite', { ...card, width: 106 })).toBe('Merry Kite');
    expect(inLines('Gotita de Brisa', { ...card, width: 90 })).toBe('Gotita\nde Brisa');
    expect(inLines('Constantinopolitana', card)).toBe('Constantinopolitana');
  });
  it('take a second line only when they need one', () => {
    expect(nameCards(['Brave Kite'], 4, 382, 1).height).toBeLessThan(
      nameCards(['Whistling Hedgehog'], 4, 312, 1).height,
    );
  });
});

describe('the jar', () => {
  const player = () => newPlayer(content, { id: 'p1', now: 0, guest: true });
  const first = familyQuest(content, 0)!;
  const need = targetOf(first.objective);
  const withJar = (change: { progress?: number; others?: number; claimed?: boolean; id?: string }) => {
    const state = player();
    state.quests.family = [{ id: first.id, objective: first.objective, progress: 0, claimed: false, ...change }];
    return jarOf(state, content);
  };

  it('stands there for a guest from the first day, and is empty', () => {
    const state = player();
    expect(state.quests.family.length).toBeLessThanOrEqual(1);
    expect(withJar({})).toMatchObject({ have: 0, need, share: 0, full: false, quest: { id: first.id } });
  });
  it('adds up what everybody has done, and works before the server has said anything', () => {
    expect(withJar({ progress: 3 })).toMatchObject({ have: 3, full: false });
    expect(withJar({ progress: 3, others: 7 })).toMatchObject({ have: 10, share: 10 / need, full: false });
  });
  it('is never more than full', () => {
    expect(withJar({ progress: 9, others: need })).toMatchObject({ have: need, share: 1, full: true });
  });
  it('is no present any more when it was opened', () => {
    expect(withJar({ progress: need, claimed: true })).toMatchObject({ full: false, state: { claimed: true } });
  });
  it('is nothing when this app does not know it, or when there is none', () => {
    expect(withJar({ id: 'from-a-newer-app' })).toBeNull();
    const state = player();
    state.quests.family = [];
    expect(jarOf(state, content)).toBeNull();
  });
  it('shows the first bit of help at once, and looks full only when it is', () => {
    const pieces = (progress: number, claimed = false) => piecesIn(withJar({ progress, claimed }));
    expect(pieces(0)).toBe(0);
    expect(pieces(1)).toBe(1);
    expect(pieces(need / 2)).toBe(PIECES / 2);
    expect(pieces(need - 1)).toBe(PIECES - 1);
    expect(pieces(need)).toBe(PIECES);
    expect(pieces(need, true)).toBe(0);
    expect(piecesIn(null)).toBe(0);
  });
  it('is filled by the family and opened by a touch, as the rules see it', () => {
    const at = { now: Date.UTC(2026, 4, 12, 12), tz: 0, content };
    const filled = execute(
      newPlayer(content, { id: 'p1', now: at.now, guest: true }),
      { type: 'sys.family', number: 0, week: '2026-W20', others: need },
      at,
    );
    if (!filled.ok) throw new Error(filled.message);
    expect(jarOf(filled.state, content)?.full).toBe(true);
    const opened = execute(filled.state, { type: 'quest.claim', id: first.id }, at);
    if (!opened.ok) throw new Error(opened.message);
    expect(jarOf(opened.state, content)).toMatchObject({ full: false, state: { claimed: true } });
  });
});

describe('the words', () => {
  it.each(['en', 'es'] as const)('never speak of a day, a week or a hurry, in %s', (language) => {
    const t = createTranslator(language);
    const near = [
      t('family.jar.ours'),
      t('family.jar.full'),
      t('family.jar.open'),
      t('family.jar.opened'),
      t('family.jar.next'),
      ...content.quests.filter((quest) => quest.tier === 'family').map((quest) => quest.text),
    ];
    for (const line of near) expect(line).not.toMatch(/week|today|day\b|left|semana|hoy|día|queda/i);
  });
});
