/** A family that may buy something, and short words for an order. */
import type { ConfirmOrderRequest, CreateOrderResponse, OfferDef } from '@game/core';
import type { Answer, Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';

/** An offer of the shipped shop with these properties. The tests do not care which one it is. */
export function realOffer(
  world: World,
  wanted: (o: OfferDef, cents: number) => boolean = () => true,
): OfferDef & { cents: number } {
  for (const o of world.services.live.content.offers) {
    if (o.price.currency !== 'real' || o.minLevel || o.eventId) continue;
    if (wanted(o, o.price.cents)) return { ...o, cents: o.price.cents };
  }
  throw new Error('The shop has no such offer');
}
/** Clothes that can be bought once. */
export const outfit = (world: World, skip = 0) =>
  realOffer(world, (o) => o.lifetimeCap === 1 && !!o.grants.every((g) => g.type === 'cosmetic') && skip-- <= 0);
/** Things that lie in the bag, once a day. */
export const pack = (world: World) => realOffer(world, (o) => !!o.dailyCap && o.grants.some((g) => g.type === 'item'));
/** Can be bought again and again. */
export const pass = (world: World) => realOffer(world, (o) => !o.dailyCap && !o.lifetimeCap);

/** Cloud Rides and the like are for sale only when the operators say so. A server starts without them. */
export async function sellShortcuts({ services: { live } }: World, yes: boolean): Promise<void> {
  await live.save({ ...live.config, flags: { ...live.config.flags, sellShortcuts: yes } }, 'editor@example.com');
}

/** A verified grown-up who has switched purchases on. */
export async function buyer(world: World): Promise<Phone> {
  const parent = await world.parent();
  await world.settled();
  await world.phone().ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', parent.email) } });
  await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body: { purchases: 'on' } });
  return parent;
}

export const order = (
  phone: Phone,
  offerId: string,
  forPlayerId = phone.id,
  provider: 'google' | 'apple' | 'sandbox' = 'google',
): Promise<Answer<CreateOrderResponse>> =>
  phone.call('POST /v1/shop/orders', { body: { offerId, forPlayerId, provider } });
/** By somebody who knows that the same thing is on its way already, and wants a second one. */
export const orderAgain = (
  phone: Phone,
  offerId: string,
  forPlayerId = phone.id,
): Promise<Answer<CreateOrderResponse>> =>
  phone.call('POST /v1/shop/orders', { body: { offerId, forPlayerId, provider: 'google', again: true } });

export const confirm = (phone: Phone, id: string, receipt: ConfirmOrderRequest['receipt']) =>
  phone.call('POST /v1/shop/orders/:id/confirm', { params: { id }, body: { receipt } });

/** Orders and pays. */
export async function buy(world: World, phone: Phone, offerId: string, forPlayerId?: string) {
  const { body, error } = await order(phone, offerId, forPlayerId);
  if (error) throw new Error(`${offerId}: ${error}`);
  const receipt = world.store.pay(body);
  return { id: body.orderId, receipt, answer: await confirm(phone, body.orderId, receipt) };
}
