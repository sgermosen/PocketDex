/** The little shop (earned buttons), deliveries of the family store, and the wardrobe. */

import { BALANCE } from '../balance.ts';
import { activeEvents } from '../calendar.ts';
import type { CommandOf } from '../commands.ts';
import type { Grant } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { boughtFlag, FREE_RIDE_FLAG } from '../flags.ts';
import { COSMETIC_SLOTS } from '../ids.ts';

/** Would this give anything that the player does not have yet? */
const useful = (g: Engine, x: Grant): boolean =>
  x.type === 'cosmetic'
    ? !g.s.wardrobe.owned.includes(x.id)
    : x.type !== 'pot' || g.s.pots.length < BALANCE.garden.maxPots;

export function shopBuy(g: Engine, cmd: CommandOf<'shop.buy'>): void {
  const { s, c } = g;
  const offer = c.offerById.get(cmd.offer);
  need(offer, 'notFound', 'Not on the shelf');
  if (offer.price.currency !== 'buttons') fail('parentOnly', 'Only in the family store');
  if (offer.minLevel && s.level < offer.minLevel) fail('locked', `From keeper level ${offer.minLevel}`);
  if (offer.eventId && !activeEvents(c, g.ctx).some((e) => e.id === offer.eventId))
    fail('notReady', 'Only during the festival');
  const key = boughtFlag(offer.id);
  const bought = s.flags[key] ?? 0;
  if (offer.lifetimeCap !== undefined && bought >= offer.lifetimeCap) fail('lifetimeCap', 'You already have it');
  if (!offer.grants.some((x) => useful(g, x))) fail('lifetimeCap', 'You already have it');
  g.useDaily(`offer:${offer.id}`, offer.dailyCap);
  g.wallet('buttons', -offer.price.amount, `shop:${offer.id}`);
  s.flags[key] = bought + 1;
  g.grant(offer.grants, `shop:${offer.id}`);
  g.emit({ type: 'bought', offer: offer.id, grants: offer.grants });
}

/**
 * A paid order is delivered, also when the offer has disappeared from the shelf in the meantime. Only a look that is
 * there already is not: two grown-ups can pay for the same one at the same moment, and the second money has to go back.
 */
export function sysPurchase(g: Engine, cmd: CommandOf<'sys.purchase'>): void {
  const offer = g.c.allOffersById.get(cmd.offer);
  need(offer, 'notFound', 'Unknown offer');
  if (!offer.grants.some((x) => useful(g, x))) fail('lifetimeCap', 'Paid twice: it was there already');
  const key = boughtFlag(offer.id);
  g.s.flags[key] = (g.s.flags[key] ?? 0) + 1;
  g.grant(offer.grants, `store:${cmd.orderId}`, true);
  g.emit({ type: 'bought', offer: offer.id, grants: offer.grants });
}

const count = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** Takes back what a refunded order gave, as far as it is still there. Never goes below zero, never refuses. */
export function sysRevoke(g: Engine, cmd: CommandOf<'sys.revoke'>): void {
  const { s } = g;
  if (!Array.isArray(cmd.grants)) fail('invalid', 'Not a list of rewards');
  for (const x of cmd.grants) {
    switch (x.type) {
      case 'item': {
        // nobody has paid for the free ride of the week
        const free = s.flags[FREE_RIDE_FLAG] && g.c.itemById.get(x.id)?.effect.type === 'ride' ? 1 : 0;
        const qty = Math.min((s.bag[x.id] ?? 0) - free, count(x.qty));
        if (qty > 0) g.take(x.id, qty);
        break;
      }
      case 'cosmetic':
        s.wardrobe.owned = s.wardrobe.owned.filter((id) => id !== x.id);
        for (const slot of COSMETIC_SLOTS) if (s.wardrobe.equipped[slot] === x.id) delete s.wardrobe.equipped[slot];
        break;
      case 'seed': {
        const i = s.seedBox.findIndex((b) => b.bound && b.speciesId === x.speciesId);
        if (i >= 0) s.seedBox.splice(i, 1);
        break;
      }
      case 'pass':
        s.passDays = Math.max(0, s.passDays - count(x.days));
        if (s.passDays === 0) s.day.pass = false;
        break;
      default:
        break;
    }
  }
}

export function wardrobeEquip(g: Engine, cmd: CommandOf<'wardrobe.equip'>): void {
  const w = g.s.wardrobe;
  if (!COSMETIC_SLOTS.includes(cmd.slot)) fail('invalid', 'Unknown slot');
  if (cmd.id === null) {
    delete w.equipped[cmd.slot];
    return;
  }
  const def = g.c.cosmeticById.get(cmd.id);
  need(def, 'notFound', 'Unknown look');
  if (def.slot !== cmd.slot) fail('invalid', 'It does not go there');
  if (!w.owned.includes(cmd.id)) fail('locked', 'Not in your wardrobe yet');
  w.equipped[cmd.slot] = cmd.id;
}
