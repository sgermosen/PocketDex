/**
 * What stands on the stall of Nana Mira, and what can be done with it. The order is the one of the content, today and next month:
 * nothing is sorted by price, nothing changes places, nothing is said to be new. What costs real money is not known here at all.
 */
import type { Clock, CosmeticDef, GameContent, OfferDef, PlayerState } from '@game/core';
import { activeEvents, COSMETIC_SLOTS, execute } from '@game/core';
import type { Screens } from '../../contracts/nav.ts';
import type { IconName } from '../../ui/icons/names.ts';
import { iconOr } from '../../ui/icons/names.ts';

export type ShelfId = 'treats' | 'helpers' | 'garden' | 'clothes';
export interface StallShelf {
  id: ShelfId;
  offers: readonly OfferDef[];
}
const ORDER: readonly ShelfId[] = ['treats', 'helpers', 'garden', 'clothes'];

/** null = not on this stall. Whatever costs real money belongs to the rooms of the grown-ups. */
export function shelfOf(offer: OfferDef, content: GameContent): ShelfId | null {
  if (offer.price.currency !== 'buttons') return null;
  if (offer.section === 'wardrobe') return 'clothes';
  const kinds = offer.grants.map((grant) =>
    grant.type === 'item' ? content.itemById.get(grant.id)?.kind : grant.type,
  );
  if (offer.section === 'seeds' || kinds.some((kind) => kind === 'pot' || kind === 'seed')) return 'garden';
  return kinds.length > 0 && kinds.every((kind) => kind === 'treat') ? 'treats' : 'helpers';
}

/** The look inside, when there is one. */
export function lookOf(offer: OfferDef, content: GameContent): CosmeticDef | undefined {
  for (const grant of offer.grants) if (grant.type === 'cosmetic') return content.cosmeticById.get(grant.id);
  return undefined;
}

/** Shelves with something on them. A thing of a festival lies here while the festival is on. */
export function shelves(content: GameContent, clock: Clock): StallShelf[] {
  const festivals = new Set(activeEvents(content, clock).map((event) => event.id));
  const here = content.offers.filter((offer) => !offer.eventId || festivals.has(offer.eventId));
  const drawer = (offer: OfferDef): number => {
    const look = lookOf(offer, content);
    return look ? COSMETIC_SLOTS.indexOf(look.slot) : COSMETIC_SLOTS.length;
  };
  return ORDER.map((id) => {
    const offers = here.filter((offer) => shelfOf(offer, content) === id);
    // hats beside hats. Those of one drawer keep the order of the content
    return { id, offers: id === 'clothes' ? offers.sort((a, b) => drawer(a) - drawer(b)) : offers };
  }).filter(({ offers }) => offers.length > 0);
}

export type OfferState =
  | { is: 'open' }
  /** Not enough buttons yet. */
  | { is: 'saving'; missing: number }
  /** Wakes up at this keeper level. */
  | { is: 'asleep'; level: number }
  /** Enough of it for today. */
  | { is: 'enough' }
  | { is: 'yours' };

/** Asks the rules without buying anything. null = it cannot be had at the moment, for example because its festival is over. */
export function stateOf(offer: OfferDef, player: PlayerState, content: GameContent, clock: Clock): OfferState | null {
  const answer = execute(player, { type: 'shop.buy', offer: offer.id }, { now: clock.now, tz: clock.tz, content });
  if (answer.ok) return { is: 'open' };
  switch (answer.error) {
    case 'notEnoughMoney':
      return { is: 'saving', missing: Math.max(1, priceOf(offer) - player.wallet.buttons) };
    case 'locked':
      return { is: 'asleep', level: offer.minLevel ?? player.level + 1 };
    case 'dailyCap':
      return { is: 'enough' };
    case 'lifetimeCap':
      return { is: 'yours' };
    default:
      return null;
  }
}

/** In buttons. */
export const priceOf = (offer: OfferDef): number => (offer.price.currency === 'buttons' ? offer.price.amount : 0);

export interface Inside {
  icon: IconName;
  name: string;
  count: number;
}
/** Everything in it, as pictures: a child who cannot read looks for the treat of its friend here. */
export const insideOf = (offer: OfferDef, content: GameContent): Inside[] =>
  offer.grants.map((grant): Inside => {
    if (grant.type === 'item') {
      const item = content.itemById.get(grant.id);
      return { icon: iconOr(item?.icon, 'gift'), name: item?.name ?? offer.name, count: grant.qty };
    }
    if (grant.type === 'cosmetic') {
      const look = content.cosmeticById.get(grant.id);
      return { icon: iconOr(look && `slot-${look.slot}`, 'gift'), name: look?.name ?? offer.name, count: 1 };
    }
    return { icon: iconOr(offer.icon, 'gift'), name: offer.name, count: 1 };
  });

const WISHES = { supplies: 'treats', seeds: 'garden', wardrobe: 'clothes' } as const;
/** Where the stall opens. The garden and the wardrobe send people to their own shelf. */
export const shelfFor = (params: Screens['shop']): ShelfId => WISHES[params?.shelf ?? 'supplies'];
