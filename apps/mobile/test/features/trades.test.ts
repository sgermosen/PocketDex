import { content } from '@game/content';
import type { Creature, OfferedCreature, PlayerState, TradeInfo } from '@game/core';
import { DEFAULT_AVATAR, newPlayer, offeredCreature } from '@game/core';
import { describe, expect, it } from 'vitest';
import {
  isSame,
  lights,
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
  status?: TradeInfo['status'];
  mine?: OfferedCreature | null;
  theirs?: OfferedCreature | null;
  nods?: [me: boolean, other: boolean];
}
/** A trade that this player has begun. */
const begun = ({ status = 'open', mine = MINE, theirs = null, nods = [false, false] }: Table = {}): TradeInfo => ({
  id: `${status}-${nods}`,
  from: { playerId: 'me', nickname: 'Brave Lantern', offer: mine!, confirmed: nods[0] },
  to: { playerId: 'you', nickname: 'Kind Kite', offer: theirs, confirmed: nods[1] },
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
    expect(myTurn(null, 'me')).toBe('show');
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

  it('knows which side is mine', () => {
    expect(sidesOf(begun(), 'me')).toMatchObject({ mine: { playerId: 'me' }, other: { playerId: 'you' } });
    expect(sidesOf(asked(both), 'me')).toMatchObject({ mine: { playerId: 'me' }, other: { playerId: 'you' } });
  });
});

describe('the four lights', () => {
  it('go on one after the other', () => {
    expect(lights(null)).toEqual(['now', 'off', 'off', 'off']);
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

describe('the list of the tables', () => {
  it('begins with what is asked of me, and keeps the order of the server inside of each group', () => {
    const trades = [
      begun({ status: 'done', ...both }),
      begun(),
      asked(),
      begun({ status: 'waitingParent', ...both }),
      begun({ status: 'answered', ...both }),
      begun({ status: 'expired' }),
    ];
    const { mine, running, over } = sortTrades(trades, 'me');
    expect(mine).toEqual([trades[2], trades[4]]);
    expect(running).toEqual([trades[1], trades[3]]);
    expect(over).toEqual([trades[0], trades[5]]);
  });
});

describe('what a nod is for', () => {
  it('is this one and no other, however alike they are', () => {
    expect(isSame(THEIRS, { ...THEIRS })).toBe(true);
    expect(isSame(THEIRS, { ...THEIRS, uid: 't2' })).toBe(false);
    expect(isSame(THEIRS, null)).toBe(false);
    expect(isSame(null, null)).toBe(true);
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
