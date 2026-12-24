import type { OfferDef } from '@game/core';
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
