import type { OfferDef } from '@game/core';
import { describeGrants } from './grants.ts';
import { festivalName } from './names.ts';

/** How often and when an offer can be bought: 'once, from level 4'. */
export const describeLimits = (o: OfferDef): string =>
  [
    o.dailyCap ? `${o.dailyCap} a day` : '',
    o.lifetimeCap ? (o.lifetimeCap === 1 ? 'once' : `${o.lifetimeCap} times in all`) : '',
    o.minLevel ? `from level ${o.minLevel}` : '',
    o.eventId ? `during ${festivalName(o.eventId)}` : '',
  ]
    .filter(Boolean)
    .join(', ');

/** What is inside, unless the name of the offer says it already. */
export function contentsOf(o: OfferDef): string | undefined {
  const text = describeGrants(o.grants);
  return text === o.name ? undefined : text;
}
