/**
 * What a change in the console may sell and give away. When the support team gives a single player something large, two
 * people have to agree (`needsSecondPerson` in the core). A change of the running game has one author and reaches everybody,
 * so nothing that large may hide in it: not in one offer or one festival, and not in many small ones that a player gets on
 * the same day. What is as shipped takes no room: somebody has weighed it. The rest is the charter (docs/ENGAGEMENT.md: E1,
 * E2, E8), which the tests hold for shipped offers and nobody else for typed ones.
 */
import type { EventDef, Grant, ItemEffect, OfferDef, QuestDef, RawContent } from '@game/core';
import { BALANCE, clockOfDay, isEventActive } from '@game/core';
import type { ContentProblem } from './validate.ts';

const { items: MOST_ITEMS, amount: MOST_AMOUNT } = BALANCE.support;
const AGREE = 'for something that large, two people of the team have to agree';
const AMOUNTS = ['buttons', 'thread', 'light', 'xp'] as const;
const TOO_MUCH = `more than one person may give alone: at most ${MOST_ITEMS} items and looks, and ${MOST_AMOUNT} each of buttons, thread, Light and experience`;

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
/** Pieces, an amount or days. */
const sizeOf = (g: Grant): number => ('qty' in g ? g.qty : 'amount' in g ? g.amount : 'days' in g ? g.days : 1);

/** Everything of one kind together: ten small presents are one large one. */
const sumOf = (grants: readonly Grant[], ...types: Array<Grant['type']>): number =>
  grants.reduce((sum, g) => sum + (types.includes(g.type) ? sizeOf(g) : 0), 0);
const isTooMuch = (grants: readonly Grant[]): boolean =>
  sumOf(grants, 'item', 'cosmetic') > MOST_ITEMS || AMOUNTS.some((type) => sumOf(grants, type) > MOST_AMOUNT);

const effectOf = (g: Grant, raw: RawContent): ItemEffect['type'] | undefined =>
  g.type === 'item' ? raw.items.find((item) => item.id === g.id)?.effect.type : undefined;

/** Some families have paid for this look. */
const isSoldForMoney = (look: string, raw: RawContent): boolean =>
  raw.offers.some(({ price, grants }) => price.currency === 'real' && grants.some((g) => g.type === 'cosmetic' && g.id === look));

/** Same data, whatever the order of the keys. */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
  return [...keys].every((k) => sameData(x[k], y[k]));
}

// ---------------------------------------------------------------- offers

const ENDLESS = Number.POSITIVE_INFINITY;

/** For buttons, and not on the shipped terms: something else, for less, or more often. */
function isNewForButtons({ id, price, grants, dailyCap = ENDLESS, lifetimeCap = ENDLESS }: OfferDef, raw: RawContent): boolean {
  if (price.currency !== 'buttons') return false;
  const old = raw.offers.find((o) => o.id === id);
  const isAsShipped =
    old?.price.currency === 'buttons' &&
    price.amount >= old.price.amount &&
    dailyCap <= (old.dailyCap ?? ENDLESS) &&
    lifetimeCap <= (old.lifetimeCap ?? ENDLESS) &&
    sameData(grants, old.grants);
  return !isAsShipped;
}

/** Everything that a player can buy there on one day. A look that is there already is not sold again. */
function onOneDay({ grants, dailyCap = ENDLESS, lifetimeCap = ENDLESS }: OfferDef): Grant[] {
  const times = Math.min(dailyCap, lifetimeCap);
  return grants.map((g) => ('qty' in g ? { ...g, qty: g.qty * times } : 'amount' in g ? { ...g, amount: g.amount * times } : g));
}

const nameOf = (g: Grant): string => ('id' in g ? `${g.type} ${g.id}` : 'speciesId' in g ? `${g.type} ${g.speciesId}` : g.type);
/** Is everything in it that was promised, and as much of it? */
const holds = (grants: readonly Grant[], promised: readonly Grant[]): boolean =>
  promised.every((p) => grants.some((g) => nameOf(g) === nameOf(p) && sizeOf(g) >= sizeOf(p)));

export function offerProblems(offer: OfferDef, raw: RawContent): ContentProblem[] {
  const where = `offer ${offer.id}`;
  const problems: ContentProblem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', where, message });
  const { price, grants } = offer;
  const old = raw.offers.find((o) => o.id === offer.id);
  const shipped = old?.price;
  const isReal = price.currency === 'real';
  const isNew = isNewForButtons(offer, raw);

  const cost = isReal ? price.cents : price.amount;
  if (!Number.isInteger(cost) || cost <= 0) error('needs a price that is a whole number above 0');
  // the monthly limit of a family counts with our price, and the store takes its own
  else if (shipped?.currency === 'real' && !(isReal && price.cents === shipped.cents)) error('has another price than in the stores');
  if (isReal && shipped?.currency !== 'real') problems.push({ level: 'warning', where, message: 'has to exist in both stores first' });

  if (!grants.length) error('gives nothing');
  // for one button it would be a present
  else if (isTooMuch(grants)) error(`gives ${TOO_MUCH}`);
  else if (isNew && isTooMuch(onOneDay(offer))) error(`can be bought so often that it gives on one day ${TOO_MUCH}`);
  // the pages of the stores say what is in it, and families pay for that
  else if (isReal && shipped?.currency === 'real' && !holds(grants, old!.grants)) error('gives less than the stores promise');

  for (const g of grants) {
    const effect = effectOf(g, raw);
    const name = g.type === 'item' ? `"${g.id}"` : KINDS[g.type];
    if (isReal) {
      // no Lantern Key: a ride replaces the rain, a key replaces the walk on a dry day as well
      const isSold = g.type === 'cosmetic' || g.type === 'pass' || effect === 'ride';
      // the content check has its own words for what is earned, for seeds and for things that do not exist
      const isSaid = 'amount' in g || effect === 'seed' || (g.type === 'item' && !effect);
      if (!isSold && !isSaid) error(`sells ${name} for money: only looks, the Keeper Pass and Cloud Rides are sold`);
    } else if (g.type === 'buttons') error('sells buttons for buttons');
    else if (effect === 'seed' || effect === 'memory') error(`sells ${name}, which is left to luck: random content is never sold`);
    else if (g.type === 'cosmetic') {
      if (isSoldForMoney(g.id, raw)) error(`gives "${g.id}" for buttons, which is sold for money`);
    } else if (g.type === 'pot') {
      // a pot too many turns into buttons
      if (isNew) error(`gives ${name} on other terms than the shipped offers: ${AGREE}`);
    } else if (!isCounted(g)) error(`gives ${name} for buttons: ${AGREE}`);
  }
  return problems;
}

/** Each of them small, and together on one day as much as somebody likes. */
export function offersTogether(offers: readonly OfferDef[], raw: RawContent): ContentProblem[] {
  const small = offers.filter((o) => isNewForButtons(o, raw)).map(onOneDay).filter((grants) => !isTooMuch(grants));
  return isTooMuch(small.flat()) ? [{ level: 'error', where: 'new offers for buttons', message: `give together on one day ${TOO_MUCH}` }] : [];
}

// ---------------------------------------------------------------- festivals

/** The kinds of rewards that a quest of a festival may have. A new kind of the core is refused until somebody has thought about it. */
export const FESTIVAL_GIVES: ReadonlySet<Grant['type']> = new Set(['item', ...AMOUNTS, 'cosmetic', 'meet', 'seed']);

/** The rewards of a festival: all quests together what one person may give alone, and each of its own creatures once. */
export function questProblems(festival: EventDef, raw: RawContent): ContentProblem[] {
  const problems: ContentProblem[] = [];
  const error = (where: string, message: string): void => void problems.push({ level: 'error', where, message });
  const given = new Set<string>();
  for (const { id, tier, eventId, rewards } of festival.quests) {
    const where = `quest ${id}`;
    if (tier !== 'event' || eventId !== festival.id) error(where, `is not marked as a quest of ${festival.id}`);
    for (const g of rewards) {
      if (!FESTIVAL_GIVES.has(g.type)) error(where, `gives ${KINDS[g.type]}: ${AGREE}`);
      else if (g.type === 'meet' || g.type === 'seed') {
        const creature = raw.species.find((s) => s.id === g.speciesId);
        if (creature && creature.eventId !== festival.id) error(where, `gives "${g.speciesId}", which does not belong to ${festival.id}`);
        else if (given.has(g.speciesId)) error(where, `gives "${g.speciesId}" once more: a festival gives each of its creatures once`);
        given.add(g.speciesId);
      } else if (g.type === 'cosmetic' && isSoldForMoney(g.id, raw)) error(where, `gives "${g.id}", which is sold for money`);
    }
  }
  if (isTooMuch(festival.quests.flatMap((q) => q.rewards))) error(`festival ${festival.id}`, `gives ${TOO_MUCH}`);
  return problems;
}

/** What it gives, without the quests that are as shipped: on the same days, for the same deed, the same rewards. */
function newRewards({ id, window, quests }: EventDef, raw: RawContent): Grant[] {
  const old = raw.events.find((e) => e.id === id && sameData(e.window, window))?.quests ?? [];
  const isAsShipped = ({ id, objective, rewards }: QuestDef): boolean =>
    old.some((q) => q.id === id && sameData(q.objective, objective) && sameData(q.rewards, rewards));
  return quests.filter((q) => !isAsShipped(q)).flatMap((q) => q.rewards);
}

/** When it begins. One that comes every year meets the others in the year of their first day, in the next one, or never. */
function firstDays({ window: w }: EventDef, all: readonly EventDef[]): string[] {
  if ('from' in w) return [w.from];
  const years = all.flatMap(({ window }) => ('from' in window ? [Number(window.from.slice(0, 4))] : []));
  return [...new Set([2028, ...years, ...years.map((year) => year + 1)])].map((year) => `${year}-${w.start}`);
}

/**
 * One walk counts for every festival of the day, so changed ones that share a day may give together what one of them may give.
 * More is only given from the first day of one of them on: no other day has to be looked at.
 */
export function festivalsTogether(festivals: readonly EventDef[], raw: RawContent): ContentProblem[] {
  const small = festivals.map((festival) => ({ festival, gives: newRewards(festival, raw) })).filter(({ gives }) => gives.length && !isTooMuch(gives));
  return small.flatMap(({ festival }): ContentProblem[] => {
    const others = firstDays(festival, festivals)
      .map(clockOfDay)
      .map((clock) => small.filter((other) => isEventActive(other.festival, clock)))
      .find((running) => isTooMuch(running.flatMap(({ gives }) => gives)))
      ?.filter((other) => other.festival !== festival)
      .map((other) => `"${other.festival.name}"`);
    if (!others) return [];
    return [{ level: 'error', where: `festival ${festival.id}`, message: `gives together with ${others.join(', ')} on the same day ${TOO_MUCH}` }];
  });
}
