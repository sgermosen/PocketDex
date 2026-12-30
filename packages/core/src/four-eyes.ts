/** Gifts from the support team: what one person may give alone, and what a second one has to look at first. */
import { BALANCE } from './balance.ts';
import type { GameContent, Grant } from './content-types.ts';

/** Whole numbers above zero. Everything else counts as endless, so that nothing can ever make a sum smaller. */
const counted = (n: number): number => (Number.isInteger(n) && n > 0 ? n : Number.POSITIVE_INFINITY);

/**
 * Small are some items, buttons, thread, Light and experience, each kind added up. Everything else is large, also a kind
 * that nobody has thought of here, and a dream seed from the bag: a creature comes out of it. Whoever asks puts in what
 * this player has got lately as well: ten small gifts are one large one.
 */
export function needsSecondPerson(grants: readonly Grant[], { itemById }: Pick<GameContent, 'itemById'>): boolean {
  let items = 0;
  const amounts = { buttons: 0, thread: 0, light: 0, xp: 0 };
  for (const grant of grants) {
    switch (grant.type) {
      case 'item': {
        const effect = itemById.get(grant.id)?.effect.type;
        if (effect === undefined || effect === 'seed') return true;
        items += counted(grant.qty);
        break;
      }
      case 'buttons':
      case 'thread':
      case 'light':
      case 'xp':
        amounts[grant.type] += counted(grant.amount);
        break;
      default:
        return true;
    }
  }
  return items > BALANCE.support.items || Object.values(amounts).some((amount) => amount > BALANCE.support.amount);
}
