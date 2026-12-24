import type { OfferDef } from '@game/core';
import { contentsOf } from '../lib/offers.ts';
import { t } from './texts.ts';

/** What a family gets for its money or its buttons. */
export const OfferContents = ({ offer }: { offer: OfferDef }) =>
  contentsOf(offer) ?? <span className="muted">{t.sameAsName}</span>;
