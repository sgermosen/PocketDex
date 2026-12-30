import { content } from '@game/content';
import type { OfferDef, OrderInfo } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { StorePrice } from '../../src/contracts/services.ts';
import {
  door,
  enoughToday,
  forMoney,
  kindOf,
  latest,
  left,
  mine,
  shown,
  spentThisMonth,
} from '../../src/features/store/store.ts';

const NOON = Date.parse('2026-12-15T12:00:00Z');
const offer = (id: string) => content.offerById.get(id)!;
const [PASS, RIDES, BEE, THANKS] = ['keeper-pass-30', 'cloud-rides-5', 'family-outfit-bee', 'supporter-pack'].map(
  offer,
) as [OfferDef, OfferDef, OfferDef, OfferDef];

let count = 0;
const order = (some: Partial<OrderInfo> & { cents?: number } = {}): OrderInfo => {
  const { cents = 299, ...rest } = some;
  return {
    id: `order-${++count}`,
    offerId: 'family-outfit-bee',
    forPlayerId: 'leo',
    price: { currency: 'real', cents },
    status: 'granted',
    createdAt: NOON - DAY,
    provider: 'google',
    ...rest,
  };
};
const priced = (ids: string[]): Record<string, StorePrice> =>
  Object.fromEntries(ids.map((id) => [id, { text: '€1', amount: 1, currency: 'EUR' }]));

describe('this month', () => {
  it('adds up what is paid, delivered, or may still be paid', () => {
    const orders = [
      order({ cents: 100 }),
      order({ cents: 200, status: 'paid' }),
      order({ cents: 400, status: 'created', createdAt: NOON - 59 * MINUTE }),
      order({ cents: 800, status: 'created', createdAt: NOON - HOUR }),
      order({ cents: 1600, status: 'expired' }),
      order({ cents: 1600, status: 'failed' }),
      order({ cents: 1600, status: 'refunded' }),
    ];
    expect(spentThisMonth(orders, NOON)).toBe(700);
  });

  it('begins at its first midnight in UTC, wherever the phone is', () => {
    const start = Date.parse('2026-12-01T00:00:00Z');
    const orders = [order({ cents: 100, createdAt: start }), order({ cents: 500, createdAt: start - 1 })];
    expect(spentThisMonth(orders, NOON)).toBe(100);
    expect(spentThisMonth(orders, start - 1)).toBe(500);
    // the same month of another year is another month
    expect(spentThisMonth(orders, Date.parse('2027-12-15T12:00:00Z'))).toBe(0);
  });

  it('never has less than nothing left', () => {
    expect(left(1000, 299)).toBe(701);
    expect(left(500, 998)).toBe(0);
  });
});

describe('what lies here', () => {
  const all = forMoney(content.offers);
  const ids = all.map(({ id }) => id);

  it('is seven things, and each is a look, a pass or a ride', () => {
    expect(ids).toHaveLength(7);
    expect(Object.fromEntries(all.map((one) => [one.id, kindOf(one)]))).toMatchObject({
      'keeper-pass-30': 'pass',
      'cloud-rides-5': 'ride',
      'supporter-pack': 'look',
      'family-lantern-toast': 'look',
    });
  });

  it('has rides only while the operators sell them', () => {
    const without = shown(content.offers, priced(ids), {}).map(({ id }) => id);
    expect(without).toEqual(ids.filter((id) => id !== 'cloud-rides-5'));
    expect(shown(content.offers, priced(ids), { sellShortcuts: true }).map(({ id }) => id)).toEqual(ids);
    expect(shown(content.offers, priced(ids), { sellShortcuts: false })).toHaveLength(6);
  });

  it('has nothing that this store does not know, and nothing for buttons', () => {
    expect(shown(content.offers, priced(['keeper-pass-30', 'basket-market']), {}).map(({ id }) => id)).toEqual([
      'keeper-pass-30',
    ]);
    expect(shown(content.offers, {}, { sellShortcuts: true })).toEqual([]);
  });

  it('begins with the one that somebody came for, and keeps the order of the others', () => {
    const found = shown(content.offers, priced(ids), { sellShortcuts: true }, 'supporter-pack').map(({ id }) => id);
    expect(found).toEqual(['supporter-pack', ...ids.filter((id) => id !== 'supporter-pack')]);
  });
});

describe('there already', () => {
  const leo = { playerId: 'leo' };

  it('knows it from the wardrobe of this phone, and from the orders for everybody else', () => {
    expect(mine(BEE, { playerId: 'mum', owned: ['outfit-bee'] }, [], NOON)).toBe(true);
    expect(mine(BEE, { playerId: 'mum', owned: ['hat-sun'] }, [], NOON)).toBe(false);
    expect(mine(BEE, leo, [order()], NOON)).toBe(true);
    expect(mine(BEE, leo, [order({ status: 'paid' })], NOON)).toBe(true);
    expect(mine(BEE, leo, [order({ forPlayerId: 'mum' })], NOON)).toBe(false);
  });

  it('is nothing that was given back, or that nobody has paid yet', () => {
    expect(mine(BEE, leo, [order({ status: 'refunded' })], NOON)).toBe(false);
    expect(mine(BEE, leo, [order({ status: 'created', createdAt: NOON - MINUTE })], NOON)).toBe(false);
  });

  it('wants every part of a pack', () => {
    const [hat, ribbon, globe] = ['hat-supporter', 'ribbon-rainbow', 'globe-starry'];
    expect(mine(THANKS, { playerId: 'mum', owned: [hat!, ribbon!] }, [], NOON)).toBe(false);
    expect(mine(THANKS, { playerId: 'mum', owned: [hat!, ribbon!, globe!] }, [], NOON)).toBe(true);
  });

  it('is never said about a pass or rides: they can be bought again', () => {
    const orders = [order({ offerId: PASS.id }), order({ offerId: RIDES.id })];
    expect(mine(PASS, { playerId: 'leo', owned: ['lantern-golden'] }, orders, NOON)).toBe(false);
    expect(mine(RIDES, leo, orders, NOON)).toBe(false);
  });

  it('one pack of rides is enough for one day of the server', () => {
    const today = order({ offerId: RIDES.id, createdAt: Date.parse('2026-12-15T00:00:00Z') });
    const before = order({ offerId: RIDES.id, createdAt: Date.parse('2026-12-14T23:59:00Z') });
    expect(enoughToday(RIDES, leo, [today], NOON)).toBe(true);
    expect(enoughToday(RIDES, leo, [before], NOON)).toBe(false);
    expect(enoughToday(RIDES, { playerId: 'mum' }, [today], NOON)).toBe(false);
    expect(enoughToday(PASS, leo, [order({ offerId: PASS.id, createdAt: NOON })], NOON)).toBe(false);
  });
});

it('the list of what was bought begins with the newest, and leaves out what nobody has paid', () => {
  const orders = [
    order({ id: 'old', createdAt: NOON - 40 * DAY }),
    order({ id: 'back', status: 'refunded', createdAt: NOON - 3 * DAY }),
    order({ id: 'closed', status: 'expired' }),
    order({ id: 'forgotten', status: 'created', createdAt: NOON - HOUR }),
    order({ id: 'asking', status: 'created', createdAt: NOON - MINUTE }),
  ];
  expect(latest(orders, NOON).map(({ id }) => id)).toEqual(['asking', 'back', 'old']);
});

it.each([
  ['a guest', { status: 'guest', role: null, emailVerified: false, purchases: 'off' }, 'account'],
  ['the phone of a child', { status: 'signedIn', role: 'kid', emailVerified: false, purchases: 'on' }, 'child'],
  ['a session without a role', { status: 'signedIn', role: null, emailVerified: true, purchases: 'on' }, 'child'],
  ['an unopened letter', { status: 'signedIn', role: 'adult', emailVerified: false, purchases: 'on' }, 'letter'],
  ['a new family', { status: 'signedIn', role: 'adult', emailVerified: true, purchases: 'off' }, 'off'],
  ['a family that buys', { status: 'signedIn', role: 'adult', emailVerified: true, purchases: 'on' }, 'open'],
] as const)('%s comes to its own door', (_, who, expected) => {
  expect(door(who)).toBe(expected);
});
