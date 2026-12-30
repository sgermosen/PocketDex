/** What the family store knows without asking anybody: who may come in, what lies here, what was bought and what is left of the month. Pure. */
import type { LiveConfig, OfferDef, OfferId, OrderInfo } from '@game/core';
import { HOUR } from '@game/core';
import type { StorePrice } from '../../contracts/services.ts';
import type { SessionStore } from '../../contracts/state.ts';
import type { OnItsWay } from '../../state/payments.ts';

type Order = Pick<
  OrderInfo,
  'id' | 'offerId' | 'forPlayerId' | 'price' | 'status' | 'needless' | 'waits' | 'createdAt'
>;

/**
 * Puts what this phone knows beside what the server knows: a payment in cash may take days, and a receipt may be on its way.
 * The server knows what waits on the phone of another grown-up. This phone knows its own also while nobody has heard of it yet.
 */
export const withNews = <O extends Order>(orders: readonly O[], onItsWay: Readonly<Record<string, OnItsWay>>): O[] =>
  orders.map((order) => {
    if (order.status !== 'created' && order.status !== 'expired') return order;
    const news = onItsWay[order.id];
    if (news === 'paid') return { ...order, status: 'paid' };
    return news || order.waits ? { ...order, status: 'created', waits: true } : order;
  });

/** The server counts an order that nobody has paid yet for so long. */
const OPEN_MS = HOUR;
const isOpen = (order: Order, now: number): boolean => order.status === 'created' && now - order.createdAt < OPEN_MS;
/** Not paid and not given up either. */
const isWaiting = (order: Order, now: number): boolean => order.waits === true || isOpen(order, now);
/** Paid, or perhaps about to be paid. */
const counts = (order: Order, now: number): boolean =>
  order.status === 'paid' || order.status === 'granted' || isOpen(order, now);

/** For the limit of the month, also what waits for cash or for the yes of somebody else. The server does the same. */
const mayCost = (order: Order, now: number): boolean => order.waits === true || counts(order, now);

const monthOf = (at: number): string => new Date(at).toISOString().slice(0, 7);
const dayOf = (at: number): string => new Date(at).toISOString().slice(0, 10);

/** In our cents. A month begins at its first midnight in UTC, like on the server. */
export const spentThisMonth = (orders: readonly Order[], now: number): number =>
  orders
    .filter((order) => mayCost(order, now) && monthOf(order.createdAt) === monthOf(now))
    .reduce((sum, { price }) => sum + (price.currency === 'real' ? price.cents : 0), 0);
export const left = (cap: number, spent: number): number => Math.max(0, cap - spent);
/** Does it fit into the limit? An order for the very same thing that nobody has paid yet makes room: the server puts the new one in its place. */
export function fits(offer: OfferDef, playerId: string, orders: readonly Order[], cap: number, now: number): boolean {
  const others = orders.filter(
    (one) => !(one.status === 'created' && !one.waits && one.offerId === offer.id && one.forPlayerId === playerId),
  );
  return offer.price.currency === 'real' && offer.price.cents <= left(cap, spentThisMonth(others, now));
}

export type Kind = 'look' | 'pass' | 'ride';
export const kindOf = (offer: OfferDef): Kind =>
  offer.grants.some((grant) => grant.type === 'pass') ? 'pass' : offer.shortcut ? 'ride' : 'look';

/** For whom something is bought. `owned` is only known of whoever holds this phone: the orders say it for everybody else. */
export interface Buyer {
  playerId: string;
  owned?: readonly string[];
}
const boughtBy = (offer: OfferDef, buyer: Buyer, orders: readonly Order[], now: number): Order[] =>
  orders.filter((one) => one.offerId === offer.id && one.forPlayerId === buyer.playerId && counts(one, now));

/** There already, and a second one would be nothing. A pass and rides are never "there": they can be bought again. */
export function mine(offer: OfferDef, buyer: Buyer, orders: readonly Order[], now: number): boolean {
  const looks = offer.grants.filter((grant) => grant.type === 'cosmetic');
  if (looks.length === offer.grants.length && looks.every(({ id }) => buyer.owned?.includes(id))) return true;
  // an order that is still open may never be paid
  const bought = boughtBy(offer, buyer, orders, now).filter(({ status }) => status !== 'created');
  return offer.lifetimeCap !== undefined && bought.length >= offer.lifetimeCap;
}
/** Bought often enough today. The day of the server is the one in UTC. */
export const enoughToday = (offer: OfferDef, buyer: Buyer, orders: readonly Order[], now: number): boolean =>
  offer.dailyCap !== undefined &&
  boughtBy(offer, buyer, orders, now).filter((one) => one.status !== 'created' && dayOf(one.createdAt) === dayOf(now))
    .length >= offer.dailyCap;

/** The same thing for the same person is not finished yet: whoever touches the price again would pay twice. */
export const onItsWay = (offer: OfferDef, playerId: string, orders: readonly Order[], now: number): boolean =>
  orders.some(
    (one) =>
      one.offerId === offer.id &&
      one.forPlayerId === playerId &&
      ((one.status === 'paid' && !one.needless) || isWaiting(one, now)),
  );

/** Paid, and not there yet. What only waits for cash is not paid, and beside one that has arrived it is no news. */
export function isComing(offer: OfferDef, buyer: Buyer, orders: readonly Order[], now: number): boolean {
  const bought = boughtBy(offer, buyer, orders, now);
  return (
    bought.some(({ status, needless }) => status === 'paid' && !needless) &&
    !bought.some(({ status }) => status === 'granted')
  );
}

/** How the money for something that was not needed comes back. Google does it by itself, Apple wants to be asked. */
export const wayBack = (
  provider: OrderInfo['provider'],
): 'familyStore.needless.apple' | 'familyStore.needless.google' =>
  provider === 'apple' ? 'familyStore.needless.apple' : 'familyStore.needless.google';

/** What lies here: in the order of the content, without a "most popular". The one that somebody came for lies on top. */
export const shown = (
  offers: readonly OfferDef[],
  prices: Readonly<Record<OfferId, StorePrice>>,
  flags: LiveConfig['flags'],
  wanted?: OfferId,
): OfferDef[] =>
  forMoney(offers)
    .filter((offer) => prices[offer.id] && (!offer.shortcut || flags.sellShortcuts === true))
    .sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted));
export const forMoney = (offers: readonly OfferDef[]): OfferDef[] =>
  offers.filter((offer) => offer.section === 'family' && offer.price.currency === 'real');

/** Paid, on its way, given back...: what is worth a line in the list. */
export type Bought<O extends Order> = O & { status: Exclude<Order['status'], 'expired'> };
/** Everything that was bought, the newest first. What nobody has paid is no purchase. */
export const latest = <O extends Order>(orders: readonly O[], now: number): Bought<O>[] =>
  orders
    .filter(
      (order): order is Bought<O> =>
        order.status !== 'expired' && (order.status !== 'created' || isWaiting(order, now)),
    )
    .sort((a, b) => b.createdAt - a.createdAt);

export type Door = 'account' | 'child' | 'letter' | 'off' | 'open';
/** Which page the store shows. Only the last one has prices on it. */
export function door({
  status,
  role,
  emailVerified,
  purchases,
}: Pick<SessionStore, 'status' | 'role' | 'emailVerified'> & { purchases: 'on' | 'off' }): Door {
  if (status === 'guest') return 'account';
  if (role !== 'adult') return 'child';
  if (!emailVerified) return 'letter';
  return purchases === 'on' ? 'open' : 'off';
}
