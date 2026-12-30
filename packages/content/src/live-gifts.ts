/**
 * What a change in the console may sell and give away. When the support team gives a single player something large, two
 * people have to agree (`needsSecondPerson` in the core). A change of the running game has one author and reaches everybody,
 * so nothing that large may hide in an offer or a quest. The rest is the charter (docs/ENGAGEMENT.md: E1, E2, E8), which
 * the tests hold for shipped offers and nobody else for typed ones.
 */
import type { EventDef, Grant, ItemEffect, OfferDef, RawContent } from '@game/core';
import { BALANCE } from '@game/core';
import type { ContentProblem } from './validate.ts';

const { items: MOST_ITEMS, amount: MOST_AMOUNT } = BALANCE.support;
const AGREE = 'for something that large, two people of the team have to agree';
const AMOUNTS = ['buttons', 'thread', 'light', 'xp'] as const;
const TOO_MUCH = `more than one person may give alone: at most ${MOST_ITEMS} items, and ${MOST_AMOUNT} each of buttons, thread, Light and experience`;

const KINDS: Record<Grant['type'], string> = {
  item: 'items',
  buttons: 'buttons',
  thread: 'thread',
  light: 'Light',
  xp: 'experience',
  cosmetic: 'a look',
  creature: 'a creature',
  meet: 'a creature to meet',
  seed: 'a seed with a creature in it',
  pot: 'a dream pot',
  pass: 'the Keeper Pass',
};

/** What is not simply counted is large, also a kind that nobody has thought of here. */
const isCounted = (g: Grant): boolean => g.type === 'item' || 'amount' in g;

/** Everything of one kind together: ten small presents are one large one. */
const sumOf = (grants: readonly Grant[], type: Grant['type']): number =>
  grants.reduce((sum, g) => sum + (g.type !== type ? 0 : 'qty' in g ? g.qty : 'amount' in g ? g.amount : 1), 0);
const isTooMuch = (grants: readonly Grant[]): boolean =>
  sumOf(grants, 'item') > MOST_ITEMS || AMOUNTS.some((type) => sumOf(grants, type) > MOST_AMOUNT);

const effectOf = (g: Grant, raw: RawContent): ItemEffect['type'] | undefined =>
  g.type === 'item' ? raw.items.find((item) => item.id === g.id)?.effect.type : undefined;

export function offerProblems(offer: OfferDef, raw: RawContent): ContentProblem[] {
  const where = `offer ${offer.id}`;
  const problems: ContentProblem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', where, message });
  const { price, grants } = offer;
  const shipped = raw.offers.find((o) => o.id === offer.id)?.price;
  const isReal = price.currency === 'real';

  const cost = isReal ? price.cents : price.amount;
  if (!Number.isInteger(cost) || cost <= 0) error('needs a price that is a whole number above 0');
  // the monthly limit of a family counts with our price, and the store takes its own
  else if (shipped?.currency === 'real' && !(isReal && price.cents === shipped.cents)) error('has another price than in the stores');
  if (isReal && shipped?.currency !== 'real') problems.push({ level: 'warning', where, message: 'has to exist in both stores first' });

  if (!grants.length) error('gives nothing');
  // for one button it would be a present
  if (isTooMuch(grants)) error(`gives ${TOO_MUCH}`);

  for (const g of grants) {
    const effect = effectOf(g, raw);
    const name = g.type === 'item' ? `"${g.id}"` : KINDS[g.type];
    if (isReal) {
      const isSold = g.type === 'cosmetic' || g.type === 'pass' || effect === 'ride' || effect === 'gate';
      // the content check has its own words for what is earned, for seeds and for things that do not exist
      const isSaid = 'amount' in g || effect === 'seed' || (g.type === 'item' && !effect);
      if (!isSold && !isSaid) error(`sells ${name} for money: only looks, the Keeper Pass and a way through a rainy day are sold`);
    } else if (g.type === 'buttons') error('sells buttons for buttons');
    else if (effect === 'seed' || effect === 'memory') error(`sells ${name}, which is left to luck: random content is never sold`);
    else if (!isCounted(g) && g.type !== 'cosmetic' && g.type !== 'pot') error(`gives ${name} for buttons: ${AGREE}`);
  }
  return problems;
}

/** The kinds of rewards that a quest of a festival may have. A new kind of the core is refused until somebody has thought about it. */
export const FESTIVAL_GIVES: ReadonlySet<Grant['type']> = new Set(['item', ...AMOUNTS, 'cosmetic', 'meet', 'seed']);

/** The rewards of a festival: all quests together what one person may give alone, looks, and its own creatures. */
export function questProblems(festival: EventDef, raw: RawContent): ContentProblem[] {
  const problems: ContentProblem[] = [];
  const error = (where: string, message: string): void => void problems.push({ level: 'error', where, message });
  for (const { id, tier, eventId, rewards } of festival.quests) {
    const where = `quest ${id}`;
    if (tier !== 'event' || eventId !== festival.id) error(where, `is not marked as a quest of ${festival.id}`);
    for (const g of rewards) {
      if (!FESTIVAL_GIVES.has(g.type)) error(where, `gives ${KINDS[g.type]}: ${AGREE}`);
      else if (g.type === 'meet' || g.type === 'seed') {
        const creature = raw.species.find((s) => s.id === g.speciesId);
        if (creature && creature.eventId !== festival.id) error(where, `gives "${g.speciesId}", which does not belong to ${festival.id}`);
      }
    }
  }
  if (isTooMuch(festival.quests.flatMap((q) => q.rewards))) error(`festival ${festival.id}`, `gives ${TOO_MUCH}`);
  return problems;
}
