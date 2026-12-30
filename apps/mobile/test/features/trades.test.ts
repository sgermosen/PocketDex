import { content } from '@game/content';
import type { ApprovalInfo, Creature, OfferedCreature, PlayerState, TradeInfo } from '@game/core';
import { BALANCE, DEFAULT_AVATAR, levelLimit, newPlayer, offeredCreature } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import { NetError } from '../../src/contracts/services.ts';
import type { Answers } from '../../src/features/trades/questions.ts';
import { cardsOf, isStranger, withNew, writingIn } from '../../src/features/trades/questions.ts';
import { refusal } from '../../src/features/trades/refusal.ts';
import { hopAt, LOWEST, tableIn } from '../../src/features/trades/table.ts';
import {
  beginsAt,
  keepersOf,
  kidsOf,
  laid,
  lights,
  lineOf,
  movedIn,
  myTurn,
  offers,
  onTables,
  partners,
  sidesOf,
  sortTrades,
} from '../../src/features/trades/trades.ts';
import type { Person } from '../../src/state/people-of.ts';

const creature = (uid: string, speciesId = 'soxolo', patch: Partial<Creature> = {}): Creature => ({
  uid,
  speciesId,
  level: 3,
  love: 0,
  prismatic: false,
  size: 'normal',
  metAt: 0,
  metRealm: 'cozy-hollow',
  origin: 'wild',
  buddyMeters: 0,
  sinceGlowUp: 0,
  ...patch,
});
const player = (creatures: Creature[], patch: Partial<PlayerState> = {}): PlayerState => ({
  ...newPlayer(content, { id: 'me', now: 0, guest: false }),
  creatures: Object.fromEntries(creatures.map((one) => [one.uid, one])),
  ...patch,
});

const MINE = offeredCreature(creature('m1'));
const THEIRS = offeredCreature(creature('t1', 'snoozle'));
interface Table {
  who?: string;
  status?: TradeInfo['status'];
  mine?: OfferedCreature | null;
  theirs?: OfferedCreature | null;
  nods?: [me: boolean, other: boolean];
}
/** A trade that this player has begun. */
const begun = ({
  who = 'you',
  status = 'open',
  mine = MINE,
  theirs = null,
  nods = [false, false],
}: Table = {}): TradeInfo => ({
  id: `${status}-${nods}`,
  from: { playerId: 'me', nickname: 'Brave Lantern', offer: mine!, confirmed: nods[0] },
  to: { playerId: who, nickname: 'Kind Kite', offer: theirs, confirmed: nods[1] },
  status,
  createdAt: 0,
  expiresAt: 0,
});
/** The same table from the other side. */
const asked = (table: Table = {}): TradeInfo => {
  const { from, to, ...rest } = begun(table);
  return { ...rest, from: { ...from, playerId: 'you' }, to: { ...to, playerId: 'me' } };
};
const both = { mine: MINE, theirs: THEIRS };

describe('whose turn it is', () => {
  it('goes from one side to the other, and nobody can do two things at once', () => {
    expect(myTurn(begun(), 'me')).toBe('wait');
    expect(myTurn(asked(), 'me')).toBe('answer');
    const answered = { status: 'answered', ...both } as const;
    expect(myTurn(begun(answered), 'me')).toBe('nod');
    expect(myTurn(asked(answered), 'me')).toBe('nod');
    expect(myTurn(begun({ ...answered, nods: [true, false] }), 'me')).toBe('wait');
    expect(myTurn(begun({ ...answered, nods: [false, true] }), 'me')).toBe('nod');
    expect(myTurn(asked({ ...answered, nods: [true, false] }), 'me')).toBe('nod');
  });

  it('ends with the grown-ups, and nothing is left to do afterwards', () => {
    expect(myTurn(begun({ status: 'waitingParent', ...both, nods: [true, true] }), 'me')).toBe('grownUp');
    for (const status of ['done', 'cancelled', 'expired'] as const)
      for (const trade of [begun({ status, ...both }), asked({ status, ...both })])
        expect(myTurn(trade, 'me')).toBe('over');
  });

  it('asks a grown-up at the table who signs for the child on the other side', () => {
    const waits = [begun({ status: 'waitingParent', ...both }), asked({ status: 'waitingParent', ...both })];
    const family = [
      { playerId: 'me', role: 'adult' },
      { playerId: 'dad', role: 'adult' },
      { playerId: 'you', role: 'kid' },
      { playerId: 'sister', role: 'kid' },
    ] as const;
    for (const trade of waits) expect(myTurn(trade, 'me', kidsOf(family, 'me'))).toBe('sign');
    expect([...kidsOf(family, 'me')]).toEqual(['you', 'sister']);
    // a friend of another family asks at home
    const others = family.filter(({ playerId }) => playerId !== 'you');
    for (const trade of waits) expect(myTurn(trade, 'me', kidsOf(others, 'me'))).toBe('grownUp');
    // the child itself, and somebody without a family, sign for nobody
    expect(kidsOf(family, 'you').size).toBe(0);
    expect(kidsOf([], 'me').size).toBe(0);
    // before both have nodded there is nothing to sign
    expect(myTurn(begun(), 'me', kidsOf(family, 'me'))).toBe('wait');
  });

  it('knows which side is mine', () => {
    expect(sidesOf(begun(), 'me')).toMatchObject({ mine: { playerId: 'me' }, other: { playerId: 'you' } });
    expect(sidesOf(asked(both), 'me')).toMatchObject({ mine: { playerId: 'me' }, other: { playerId: 'you' } });
  });
});

describe('the one sentence about a table', () => {
  const answered = { status: 'answered', ...both } as const;
  it('says what comes next, and to each side something else', () => {
    expect(lineOf(begun(), 'me')).toBe('waitAnswer');
    expect(lineOf(asked(), 'me')).toBe('answer');
    expect(lineOf(begun(answered), 'me')).toBe('nod');
    // whoever was asked has just chosen: now both look at it
    expect(lineOf(asked(answered), 'me')).toBe('look');
    for (const table of [begun, asked]) {
      expect(lineOf(table({ ...answered, nods: [table === begun, table !== begun] }), 'me')).toBe('waitNod');
      expect(lineOf(table({ ...answered, nods: [table !== begun, table === begun] }), 'me')).toBe('nodToo');
      for (const status of ['done', 'cancelled', 'expired'] as const)
        expect(lineOf(table({ ...answered, status }), 'me')).toBe(status);
      expect(lineOf(table({ ...answered, status: 'waitingParent' }), 'me')).toBe('grownUp');
    }
  });
});

describe('the four lights', () => {
  it('go on one after the other', () => {
    expect(lights(begun())).toEqual(['on', 'now', 'off', 'off']);
    expect(lights(begun({ status: 'answered', ...both }))).toEqual(['on', 'on', 'now', 'off']);
    expect(lights(begun({ status: 'waitingParent', ...both }))).toEqual(['on', 'on', 'on', 'now']);
    expect(lights(begun({ status: 'done', ...both }))).toEqual(['on', 'on', 'on', 'on']);
  });

  it('are dark when nothing came of it, and tell nobody how far it was', () => {
    for (const status of ['cancelled', 'expired'] as const)
      expect(lights(begun({ status, ...both, nods: [true, true] }))).toEqual(['off', 'off', 'off', 'off']);
  });
});

describe('who may lie on the table', () => {
  it('is never anybody who is loved most, helps right now, or belongs to the beginning', () => {
    const stays: Record<string, [Partial<Creature>, Partial<PlayerState>?]> = {
      'a favourite': [{ favourite: true }],
      'one of the team': [{}, { team: ['x'] }],
      'the buddy': [{}, { buddy: 'x' }],
      'the first friend': [{ origin: 'starter' }],
      'a friend from the time without an account': [{ bound: true }],
      'the first friend, long after it was imported': [{ origin: 'starter', bound: true }],
    };
    for (const [who, [patch, state]] of Object.entries(stays)) {
      const owner = player([creature('x', 'soxolo', patch), creature('y')], state);
      expect(
        offers(owner, content, new Set()).map(({ uid }) => uid),
        who,
      ).toEqual(['y']);
    }
  });

  it('is nobody who lies on another table already, and everybody again when that one is over', () => {
    const owner = player([creature('m1'), creature('m2')]);
    const away = (trade: TradeInfo) => offers(owner, content, onTables([trade], 'me')).map(({ uid }) => uid);
    expect(away(begun())).toEqual(['m2']);
    expect(away(asked({ status: 'answered', mine: THEIRS, theirs: MINE }))).toEqual(['m2']);
    expect(away(begun({ status: 'cancelled' }))).toEqual(['m1', 'm2']);
    // what lies there from the other side has nothing to do with my friends
    expect(onTables([asked()], 'me').size).toBe(0);
  });

  it('stands in the order of the album, the highest level first', () => {
    const [first, second] = [content.species[0]!.id, content.species[5]!.id];
    const owner = player([
      creature('a', second, { level: 9 }),
      creature('b', first, { level: 2 }),
      creature('c', first, { level: 7 }),
      creature('d', 'from-a-newer-game', { level: 30 }),
      creature('e', first, { level: 2 }),
    ]);
    expect(offers(owner, content, new Set()).map(({ uid }) => uid)).toEqual(['c', 'b', 'e', 'a', 'd']);
  });
});

describe('with whom', () => {
  const person = (playerId: string, family: boolean): Person => ({
    playerId,
    nickname: playerId,
    avatar: DEFAULT_AVATAR,
    family,
  });
  it('follows the rules of the family', () => {
    const people = [person('mum', true), person('friend', false)];
    const names = (trading: 'off' | 'family' | 'approved') => partners({ trading }, people).map((one) => one.playerId);
    expect(names('off')).toEqual([]);
    expect(names('family')).toEqual(['mum']);
    expect(names('approved')).toEqual(['mum', 'friend']);
  });
});

describe('the level in a new home', () => {
  const far = offeredCreature(creature('far', 'snoozle', { level: 30 }));
  it('is told when nobody there can lead it so far, and only then', () => {
    expect(beginsAt(far, 1)).toBe(levelLimit(1));
    expect(beginsAt(far, 40)).toBeNull();
    expect(beginsAt({ ...far, level: levelLimit(3) }, 3), 'it keeps every level that is possible there').toBeNull();
  });
  it('stays open where nobody has shown somebody, or nobody here knows the other keeper', () => {
    expect(beginsAt(null, 1)).toBeNull();
    expect(beginsAt(far, undefined)).toBeNull();
    const keepers = keepersOf(
      [
        { playerId: 'friend', level: 4 },
        { playerId: 'asked', level: 0 },
      ],
      [{ playerId: 'mum', level: 12 }],
    );
    expect(Object.fromEntries(keepers)).toEqual({ friend: 4, mum: 12 });
  });
});

describe('the list of the tables', () => {
  it('begins with what is asked of me, and keeps the order of the server inside of each group', () => {
    const trades = [
      begun({ status: 'done', ...both }),
      begun(),
      asked(),
      begun({ status: 'waitingParent', ...both }),
      begun({ status: 'answered', ...both }),
      begun({ status: 'expired', who: 'aunt' }),
    ];
    const { mine, running, over } = sortTrades(trades, 'me');
    expect(mine).toEqual([trades[2], trades[4]]);
    expect(running).toEqual([trades[1], trades[3]]);
    expect(over).toEqual([trades[0], trades[5]]);
    // a grown-up is asked by the child of the own table
    expect(sortTrades(trades, 'me', new Set(['you'])).mine).toEqual([trades[2], trades[3], trades[4]]);
  });

  it('tells a no until something else has ended with the same person, and every Brumigo that has come', () => {
    const trades = [
      begun(),
      begun({ status: 'cancelled' }),
      asked({ status: 'cancelled', ...both }),
      begun({ status: 'cancelled', who: 'aunt' }),
      begun({ status: 'done', ...both }),
      asked({ status: 'done', ...both }),
      begun({ status: 'expired' }),
    ];
    const { running, over } = sortTrades(trades, 'me');
    expect(running).toEqual([trades[0]]);
    expect(over).toEqual([trades[1], trades[3], trades[4], trades[5]]);
  });
});

describe('a table that has changed', () => {
  it('keeps its place in the list, and a new one is the newest', () => {
    const [first, second] = [begun(), asked({ status: 'answered', ...both })];
    const now: TradeInfo = { ...second, status: 'cancelled' };
    expect(laid([first, second], now)).toEqual([first, now]);
    expect(laid([first], second)).toEqual([second, first]);
    expect(laid([], first)).toEqual([first]);
  });
});

describe('what lies on the table', () => {
  const rooms = [
    [320, 200],
    [320, 330],
    [390, 470],
    [430, 560],
    [820, 700],
    [1180, 460],
  ] as const;

  it('fits into every room, and both Brumigos are equally large', () => {
    for (const [width, height] of rooms) {
      const table = tableIn(width, height);
      const where = `${width} x ${height}`;
      expect(table.row, where).toBe(Math.max(LOWEST, height) / 2);
      // the head stays below the edge of its own side, and the hand above the other one
      expect(table.at.y, where).toBeGreaterThanOrEqual(0);
      expect(table.at.y + table.sticker, where).toBeLessThanOrEqual(table.row);
      expect(table.at.x, where).toBeGreaterThanOrEqual(0);
      expect(table.at.x + table.sticker, where).toBeLessThanOrEqual(table.hand);
      // the words never have less room than half of the width
      expect(table.words, where).toBeGreaterThanOrEqual(width / 2);
      expect(table.words + table.hand, where).toBe(width);
    }
  });

  it('puts the words beside the face where there is no room below it, and lets a tablet have large ones', () => {
    expect(rooms.map(([width, height]) => tableIn(width, height).build)).toEqual([
      'low',
      'normal',
      'normal',
      'normal',
      'large',
      'large',
    ]);
  });

  it('gives large letters their room: one line for each text, sooner beside the face than below it', () => {
    const [low, phone, , , tablet] = rooms.map(([width, height]) => tableIn(width, height, 2));
    expect([low, phone].map((table) => table!.tight)).toEqual([true, true]);
    // a side of 150 points is high enough for usual letters only, one of 126 for none: there a level would lie on the seam
    expect(tableIn(390, 300).build).toBe('normal');
    expect(tableIn(390, 300, 2).build).toBe('low');
    expect(tableIn(360, 252).build).toBe('low');
    // a tablet has room for everything
    expect(tablet).toMatchObject({ build: 'large', tight: false });
    expect(tableIn(320, 330).tight).toBe(false);
    // nobody gets a smaller Brumigo for it
    expect(phone!.sticker).toBe(tableIn(320, 330).sticker);
  });

  it('hops to exactly the place where the other one stood, and the two never touch on the way', () => {
    for (const [width, height] of rooms) {
      const table = tableIn(width, height);
      const near = { x: table.at.x, y: table.row + table.at.y };
      const far = { x: width - table.at.x - table.sticker, y: table.at.y };
      const where = (t: number) => {
        const [up, down] = [hopAt(t, table, width, true), hopAt(t, table, width, false)];
        return [
          { x: near.x + up.x, y: near.y + up.y },
          { x: far.x + down.x, y: far.y + down.y },
        ] as const;
      };
      const [mine, theirs] = where(0);
      expect(mine).toEqual(near);
      expect(theirs).toEqual(far);
      // (the way of a hand is the way of its sticker: both hands are one mirror picture)
      const [arrived, left] = where(1);
      expect(arrived.y).toBeCloseTo(far.y);
      expect(left.y).toBeCloseTo(near.y);
      for (let t = 0; t <= 1; t += 0.05) {
        const [a, b] = where(t);
        const apart = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
        expect(apart, `${width} x ${height} at ${t.toFixed(2)}`).toBeGreaterThan(table.sticker * 0.75);
      }
    }
  });
});

describe('what was not possible at a table', () => {
  const en = createTranslator('en');
  const said = (code: string, status = 409): string =>
    refusal(en, new NetError(code, 'For developers', status), 'Kind Kite');

  it('has a sentence of its own that says what one can do', () => {
    expect(said('busy')).toContain(String(BALANCE.limits.tradesOpen));
    expect(said('dailyCap')).toContain(String(BALANCE.limits.tradesPerDay));
    expect(said('notReady')).toContain('Kind Kite');
    const all = ['busy', 'dailyCap', 'notReady', 'conflict', 'notFound'].map((code) => said(code));
    expect(new Set(all).size).toBe(all.length);
  });
  it('is a tired server, not five tables, when everything there is busy', () => {
    expect(said('busy', 503)).not.toBe(said('busy'));
    expect(said('busy', 503)).toContain('There is a lot going on right now.');
  });
  it('has the words of all pages for everything else', () => {
    expect(said('offline', 0)).toBe(en('problems.offline'));
    expect(refusal(en, new Error('something else'), 'Kind Kite')).toBe(refusal(en, null, 'Kind Kite'));
  });
});

describe('the questions for a grown-up', () => {
  const question = (id: string, createdAt: number, other?: string): ApprovalInfo => ({
    id,
    kind: 'friend',
    kid: { playerId: 'kid', nickname: 'Brave Lantern' },
    title: '',
    detail: '',
    createdAt,
    ...(other ? { other: { playerId: other, nickname: other, avatar: DEFAULT_AVATAR } } : {}),
  });

  const [first, second, third] = [question('a', 1), question('b', 2), question('c', 3)];
  const seen = [third, first, second];
  const shown = (open: ApprovalInfo[], answers: Answers = {}) =>
    cardsOf(seen, open, answers).map(({ question: { id }, said }) => [id, said]);

  it('come oldest first, and one that was answered stays in its place', () => {
    expect(shown(seen)).toEqual([
      ['a', null],
      ['b', null],
      ['c', null],
    ]);
    // the server has not heard of the answer yet, or has forgotten the question already: it is the same page
    for (const open of [seen, [third, first]])
      expect(shown(open, { b: 'no' })).toEqual([
        ['a', null],
        ['b', 'no'],
        ['c', null],
      ]);
  });

  it('stay there with a word when somebody else was quicker, but not while the own answer is on its way', () => {
    expect(shown([third, first])[1]).toEqual(['b', 'gone']);
    expect(shown([third, first], { b: 'sending' })[1]).toEqual(['b', null]);
  });

  it('are remembered as long as the page is open, and none of them twice', () => {
    expect(withNew([first], [first, third])).toEqual([first, third]);
    expect(withNew([], [second])).toEqual([second]);
    const known = [first, second];
    expect(withNew(known, [second]), 'nothing new: the same list, so that nothing is drawn again').toBe(known);
  });

  it('warn about everybody who does not sit at the own table', () => {
    const family = { members: [{ playerId: 'mum' }, { playerId: 'kid' }] } as Parameters<typeof isStranger>[1];
    expect(isStranger(question('a', 1, 'somebody'), family)).toBe(true);
    expect(isStranger(question('a', 1, 'mum'), family)).toBe(false);
    expect(isStranger(question('a', 1), family)).toBe(false);
    // as long as nobody knows who belongs to the family, everybody is a stranger
    expect(isStranger(question('a', 1, 'mum'), null)).toBe(true);
  });

  it('write who moves where so that both answers are seen, on low phones and with large letters', () => {
    // width and height without the bars of the phone, how large its letters are, and how many further lines the question has
    const written: Record<string, Parameters<typeof writingIn>> = {
      'the smallest phone': [320, 568, 1],
      'a cheap phone of 640 points, less its two bars': [360, 568, 1],
      'the same with larger letters': [360, 568, 1.3],
      'a longer one': [360, 692, 1],
      'a longer one, a family that nobody knows': [360, 692, 1, 2],
      'a longer one, and both begin at a lower level there': [360, 692, 1, 4],
      'an iPhone SE': [375, 647, 1],
      'an iPhone SE, a family that nobody knows': [375, 647, 1, 2],
      'an iPhone SE with larger letters': [375, 647, 1.3],
      'most phones': [390, 763, 1, 4],
      'most phones with larger letters': [390, 763, 1.3],
      'a phone that folds': [400, 588, 1, 2],
      'a phone that folds, and both begin at a lower level there': [400, 588, 1, 4],
      'a tablet with the largest letters': [820, 1132, 2, 4],
    };
    expect(Object.fromEntries(Object.entries(written).map(([phone, sizes]) => [phone, writingIn(...sizes)]))).toEqual({
      'the smallest phone': 'short',
      'a cheap phone of 640 points, less its two bars': 'short',
      'the same with larger letters': 'short',
      'a longer one': 'below',
      'a longer one, a family that nobody knows': 'below',
      'a longer one, and both begin at a lower level there': 'short',
      'an iPhone SE': 'below',
      'an iPhone SE, a family that nobody knows': 'short',
      'an iPhone SE with larger letters': 'short',
      'most phones': 'beside',
      'most phones with larger letters': 'below',
      'a phone that folds': 'beside',
      'a phone that folds, and both begin at a lower level there': 'short',
      'a tablet with the largest letters': 'beside',
    });
    // where the longest species has no room beside the pictures, it stands below them
    expect(writingIn(320, 568, 1.3)).toBe('below');
    expect(writingIn(360, 568, 2)).toBe('below');
  });
});

describe('who has moved in', () => {
  it('is the new one of this species, not one that came by an earlier trade', () => {
    const owner = player([
      creature('old', 'snoozle', { origin: 'trade' }),
      creature('found', 'snoozle'),
      creature('new', 'snoozle', { origin: 'trade' }),
      creature('other', 'soxolo', { origin: 'trade' }),
    ]);
    const before = new Set(['old', 'found', 'other']);
    expect(movedIn(owner.creatures, before, 'snoozle')).toBe('new');
    expect(movedIn(owner.creatures, new Set([...before, 'new']), 'snoozle')).toBeNull();
  });
});
