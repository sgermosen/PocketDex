import { content } from '@game/content';
import type { OfferDef, OrderInfo } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { StorePrice } from '../../src/contracts/services.ts';
import {
  door,
  enoughToday,
  fits,
  forMoney,
  isComing,
  kindOf,
  latest,
  left,
  mine,
  onItsWay,
  shown,
  spentThisMonth,
  wayBack,
  withNews,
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

describe('room in the limit', () => {
  it('is counted to the cent', () => {
    const spent = [order({ cents: 501, offerId: PASS.id })];
    expect(fits(PASS, 'leo', spent, 1000, NOON)).toBe(true);
    expect(fits(PASS, 'leo', [...spent, order({ cents: 1 })], 1000, NOON)).toBe(false);
    expect(fits(THANKS, 'leo', [], 998, NOON)).toBe(false);
  });

  it('does not count an open order against itself: the server puts the new one in its place', () => {
    const open = order({ offerId: THANKS.id, cents: 999, status: 'created', createdAt: NOON - MINUTE });
    expect(fits(THANKS, 'leo', [open], 1000, NOON)).toBe(true);
    // for another child, or for another thing, it counts
    expect(fits(THANKS, 'mum', [open], 1000, NOON)).toBe(false);
    expect(fits(BEE, 'leo', [open], 1000, NOON)).toBe(false);
    // what is paid counts always
    expect(fits(THANKS, 'leo', [{ ...open, status: 'paid' }], 1000, NOON)).toBe(false);
  });

  it('is empty again a second after the month has ended', () => {
    const full = [order({ cents: 999, createdAt: Date.parse('2026-12-31T23:59:30Z') })];
    expect(fits(PASS, 'leo', full, 1000, Date.parse('2026-12-31T23:59:59Z'))).toBe(false);
    expect(fits(PASS, 'leo', full, 1000, Date.parse('2027-01-01T00:00:00Z'))).toBe(true);
  });
});

describe('on its way', () => {
  const asking = (some: Partial<OrderInfo> = {}) => order({ id: 'cash', status: 'created', ...some });

  it('stays in the list for days, although the server has forgotten the order after an hour', () => {
    const [seen] = withNews([asking({ status: 'expired', createdAt: NOON - 2 * DAY })], { cash: 'pending' });
    expect(latest([seen!], NOON).map(({ id, status }) => [id, status])).toEqual([['cash', 'created']]);
    expect(onItsWay(BEE, 'leo', [seen!], NOON)).toBe(true);
    // it may still cost money, so it counts for the limit, like on the server
    expect(spentThisMonth([seen!], NOON)).toBe(299);
    expect(fits(BEE, 'leo', [seen!], 597, NOON)).toBe(false);
  });

  it('is known from the server when another grown-up has chosen to pay with cash', () => {
    const cash = asking({ status: 'expired', createdAt: NOON - 2 * DAY, waits: true });
    const seen = withNews([cash], {});
    expect(latest(seen, NOON).map(({ status }) => status)).toEqual(['created']);
    expect(spentThisMonth(seen, NOON)).toBe(299);
    expect(fits(BEE, 'leo', seen, 597, NOON)).toBe(false);
    // the same for the same child asks first. For a sister, or for something else, nobody asks
    expect(onItsWay(BEE, 'leo', seen, NOON)).toBe(true);
    expect(onItsWay(BEE, 'mia', seen, NOON)).toBe(false);
    expect(onItsWay(PASS, 'leo', seen, NOON)).toBe(false);
    // given up, or three days are over: it is sold again
    const { waits: _, ...over } = cash;
    expect(onItsWay(BEE, 'leo', withNews([over], {}), NOON)).toBe(false);
    expect(spentThisMonth(withNews([over], {}), NOON)).toBe(0);
    // the phone that has paid knows more than the server
    expect(withNews([cash], { cash: 'paid' })[0]!.status).toBe('paid');
  });

  it('is never called paid while it only waits, nor when another one has arrived', () => {
    const leo = { playerId: 'leo' };
    const waiting = withNews([asking({ waits: true })], {});
    expect(isComing(BEE, leo, waiting, NOON)).toBe(false);
    expect(isComing(BEE, leo, [...waiting, order({ status: 'paid' })], NOON)).toBe(true);
    // one of the two was paid, and the cash may still come
    const both = [...waiting, order()];
    expect(mine(BEE, leo, both, NOON)).toBe(true);
    expect(isComing(BEE, leo, both, NOON)).toBe(false);
  });

  it('is there already when it was paid and only the receipt is missing: nobody pays twice', () => {
    const seen = withNews([asking({ createdAt: NOON - MINUTE })], { cash: 'paid' });
    expect(seen[0]!.status).toBe('paid');
    expect(mine(BEE, { playerId: 'leo' }, seen, NOON)).toBe(true);
    // a second pass is possible, after a question
    const pass = withNews([asking({ offerId: PASS.id })], { cash: 'paid' });
    expect(mine(PASS, { playerId: 'leo' }, pass, NOON)).toBe(false);
    expect(onItsWay(PASS, 'leo', pass, NOON)).toBe(true);
    expect(onItsWay(PASS, 'mum', pass, NOON)).toBe(false);
  });

  it('is nothing that was paid and is not needed: that never comes, and its money goes back', () => {
    const paid = order({ offerId: 'keeper-pass-30', status: 'paid' });
    expect(onItsWay(PASS, 'leo', [paid], NOON)).toBe(true);
    expect(onItsWay(PASS, 'leo', [{ ...paid, needless: true }], NOON)).toBe(false);
    expect(wayBack('google')).toBe('familyStore.needless.google');
    expect(wayBack('apple')).toBe('familyStore.needless.apple');
  });

  it('is over as soon as the server knows the end', () => {
    for (const status of ['granted', 'failed', 'refunded'] as const) {
      const seen = withNews([asking({ status })], { cash: 'pending' });
      expect(seen[0]!.status).toBe(status);
      expect(onItsWay(BEE, 'leo', seen, NOON)).toBe(false);
    }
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
