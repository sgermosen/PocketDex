/** The campfire and the garden: collect, feed, grow, cheer, spend. */
import type { Creature, GameContent, MatchAction, MatchDef, OfferDef } from '@game/core';
import {
  allQuests,
  autoAction,
  BALANCE,
  charmEffect,
  createMatch,
  daypart,
  glowUpCheck,
  heartsOf,
  levelCost,
  levelLimit,
  matchOpen,
  playMatch,
  questDone,
  soloSetup,
  strengthOf,
} from '@game/core';
import type { ModelPlayer } from './model-player.ts';

const C = BALANCE.creature;
const SECONDS = { care: 45, cheer: 130 };
/** Buttons that a family likes to keep in the jar when it buys something nice. */
const NEST_EGG = 100;

export function atHome(p: ModelPlayer): void {
  collect(p);
  garden(p);
  if (p.tidy) sendHome(p);
  // whoever has just opened a new stage has a look at what it asks for
  let looked: string | undefined;
  do {
    looked = p.stage()?.def.id;
    feed(p);
    grow(p);
    cheer(p);
  } while (looked !== p.stage()?.def.id);
  shop(p);
  collect(p);
  p.run({ type: 'creature.buddy', uid: nextToGlow(p)?.uid ?? strongest(p)[0]?.uid ?? null });
}

/** On a bench: feeding, growing and Cheer-Offs do not need a garden. */
export function rest(p: ModelPlayer): void {
  const wanted = p.stage()?.def.goals ?? [];
  if (wanted.some((o) => o.kind === 'feed' || o.kind === 'levelup' || o.kind === 'glowup')) {
    feed(p);
    grow(p);
    p.spend(SECONDS.care);
  }
  if (p.chance(0.6) && cheer(p)) p.spend(SECONDS.cheer);
}

export function collect(p: ModelPlayer): void {
  for (const q of allQuests(p.state)) if (questDone(q) && !q.claimed) p.run({ type: 'quest.claim', id: q.id });
  for (const [stage, x] of Object.entries(p.state.realms[p.state.realm]!.stages)) {
    if (x.stars === 3 && !x.bonusClaimed) p.run({ type: 'stage.bonus', stage });
  }
}

function garden(p: ModelPlayer): void {
  for (const { id } of p.state.pots) {
    const pot = p.state.pots.find((x) => x.id === id)!;
    if (pot.seed && pot.seed.walked >= pot.seed.meters) p.run({ type: 'pot.open', pot: id });
    if (p.state.pots.find((x) => x.id === id)!.seed) continue;
    const named = p.state.seedBox[0];
    const seed = Object.keys(p.state.bag).find((i) => p.content.itemById.get(i)?.kind === 'seed');
    if (named) p.run({ type: 'pot.plant', pot: id, seedId: named.id });
    else if (seed) p.run({ type: 'pot.plant', pot: id, item: seed });
  }
}

/** The two best of a kind stay. */
function sendHome(p: ModelPlayer): void {
  const kept = new Map<string, number>();
  const uids = strongest(p).flatMap(({ uid, speciesId, bound, prismatic }) => {
    const n = kept.get(speciesId) ?? 0;
    kept.set(speciesId, n + 1);
    return n < 2 || bound || prismatic || p.state.buddy === uid || p.state.team.includes(uid) ? [] : [uid];
  });
  if (uids.length) p.run({ type: 'creature.release', uids });
}

const strengthIn = (content: GameContent, c: Creature): number => strengthOf(content.speciesById.get(c.speciesId)!, c);
const strongest = (p: ModelPlayer): Creature[] =>
  Object.values(p.state.creatures).sort((a, b) => strengthIn(p.content, b) - strengthIn(p.content, a));

/** The friend that is closest to a Glow-Up, new pages first. */
function nextToGlow(p: ModelPlayer): Creature | undefined {
  const missing = (c: Creature): number => {
    const g = p.species(c.speciesId).glowUp!;
    return (
      Math.max(0, C.hearts[g.hearts - 1]! - c.love) +
      (p.met(g.to) ? 500 : 0) +
      (g.item && !p.state.bag[g.item] ? 2000 : 0)
    );
  };
  return Object.values(p.state.creatures)
    .filter((c) => p.species(c.speciesId).glowUp)
    .sort((a, b) => missing(a) - missing(b))[0];
}

function feed(p: ModelPlayer): void {
  const next = nextToGlow(p);
  const asked = p.goals().some((o) => o.kind === 'feed');
  const guests = [...(next ? [next] : []), ...strongest(p).slice(0, asked ? 6 : 2)];
  for (const { uid, speciesId } of guests) {
    for (let i = 0; i < C.feedPerDay; i++) {
      const c = p.state.creatures[uid]!;
      if (c.fedDay === p.state.day.dayKey && (c.fedCount ?? 0) >= C.feedPerDay) break;
      const treats = Object.keys(p.state.bag).filter((id) => p.content.itemById.get(id)?.kind === 'treat');
      const favourite = p.species(speciesId).treat;
      const item = treats.includes(favourite) ? favourite : treats.sort((a, b) => p.state.bag[b]! - p.state.bag[a]!)[0];
      if (!item) return;
      p.run({ type: 'creature.feed', uid, item });
    }
  }
}

function grow(p: ModelPlayer): void {
  for (const c of Object.values(p.state.creatures)) {
    const wishes = p.species(c.speciesId).glowUp;
    const wanted = wishes && (!p.met(wishes.to) || p.goals().some((o) => o.kind === 'glowup'));
    if (wanted && glowUpCheck(p.state, c, p.content, p, true)?.ready)
      p.run({ type: 'creature.glowup', uid: c.uid, together: true });
  }
  const next = nextToGlow(p);
  const glow = next && p.species(next.speciesId).glowUp!;
  // whoever is about to grow gets its thread first
  const soon = glow && !p.met(glow.to) && heartsOf(next.love) >= glow.hearts - 1 && daypart(p) !== 'night';
  const reserve = soon ? glow.thread : 0;
  // the three strongest first, then the next three
  const friends = strongest(p).filter((c) => c.level < levelLimit(p.state.level));
  const team = friends.slice(0, C.teamSize).map((c) => c.uid);
  while (team.length) {
    const c = team.map((uid) => p.state.creatures[uid]!).sort((a, b) => a.level - b.level)[0]!;
    const cost = levelCost(c.level);
    const { thread, buttons } = p.state.wallet;
    if (c.level >= levelLimit(p.state.level) || thread - cost.thread < reserve || buttons < cost.buttons) break;
    if (!p.run({ type: 'creature.level', uid: c.uid })) break;
  }
  const asked = p.goals().some((o) => o.kind === 'levelup');
  const small = asked && Object.values(p.state.creatures).sort((a, b) => a.level - b.level)[0];
  if (small && small.level < levelLimit(p.state.level)) {
    for (let i = 0; i < 2 && p.state.wallet.thread >= levelCost(small.level + i).thread; i++)
      p.run({ type: 'creature.level', uid: small.uid });
  }
}

/** Three strong friends, whoever has what the others need first. */
function teamFor(p: ModelPlayer, def: MatchDef): string[] {
  const foes = def.foes.map((f) => p.species(f.speciesId).element);
  const fit = (c: Creature): number => {
    const { element } = p.species(c.speciesId);
    const soft = foes.filter((f) => charmEffect(element, f) === 'soft').length;
    const prickly = foes.filter(
      (f) => charmEffect(element, f) === 'prickly' || charmEffect(f, element) === 'soft',
    ).length;
    return strengthIn(p.content, c) * (1 + 0.35 * soft - 0.15 * prickly);
  };
  return Object.values(p.state.creatures)
    .sort((a, b) => fit(b) - fit(a))
    .slice(0, C.teamSize)
    .map((c) => c.uid);
}

/**
 * Plays the Cheer-Off of the open stage. Many children bring their favourites first; after a lost one they listen to
 * Wick, try once more, and then go for a walk before the next try.
 */
function cheer(p: ModelPlayer): boolean {
  for (let i = 0; i < 2; i++) {
    const stage = p.stage();
    if (!stage?.def.match || !matchOpen(p.state, stage.def, stage.progress)) return i > 0;
    const { def } = stage;
    const listens = !!p.diary.tries[def.id] || p.chance(p.habit.insight);
    const team = listens
      ? teamFor(p, def.match!)
      : strongest(p)
          .slice(0, C.teamSize)
          .map((c) => c.uid);
    p.run({ type: 'creature.team', uids: team });
    const setup = soloSetup(p.state, def.match!, def.id);
    let match = createMatch(setup, p.content);
    const actions: MatchAction[] = [];
    while (match.status === 'running') {
      const action = autoAction(match, 0, p.score())!;
      actions.push(action);
      match = playMatch(match, action)!.match;
    }
    p.run({ type: 'match.finish', stage: def.id, seed: setup.seed, actions });
    if (match.status === 'won') return true;
  }
  return true;
}

const count = (p: ModelPlayer, kinds: readonly string[]): number =>
  Object.entries(p.state.bag).reduce(
    (n, [id, qty]) => n + (kinds.includes(p.content.itemById.get(id)!.kind) ? qty : 0),
    0,
  );

function shop(p: ModelPlayer): void {
  const { content } = p;
  const buttons = (): number => p.state.wallet.buttons;
  const price = (o: OfferDef): number => (o.price.currency === 'buttons' ? o.price.amount : Number.POSITIVE_INFINITY);
  const onShelf = content.offers.filter((o) => o.price.currency === 'buttons' && p.state.level >= (o.minLevel ?? 0));
  const gives = (o: OfferDef, kinds: readonly string[]): boolean =>
    o.grants.some((g) => g.type === 'item' && kinds.includes(content.itemById.get(g.id)!.kind));

  const baskets = onShelf.filter((o) => gives(o, ['treat']));
  if (count(p, ['treat']) < 6 && baskets.length) {
    const basket = p.dice.pick(baskets);
    if (buttons() >= price(basket)) p.run({ type: 'shop.buy', offer: basket.id });
  }
  // something for the next walk, when there is nothing in the bag
  const helpers = onShelf.filter((o) => gives(o, HELPERS));
  if (count(p, HELPERS) < 1 && helpers.length) {
    const helper = p.dice.pick(helpers);
    if (buttons() >= price(helper) + NEST_EGG) p.run({ type: 'shop.buy', offer: helper.id });
  }
  const wishes = onShelf.filter(
    (o) =>
      (o.grants.some((g) => g.type === 'pot') &&
        !(p.state.flags[`bought:${o.id}`] ?? 0) &&
        p.state.pots.length < BALANCE.garden.maxPots) ||
      o.grants.some((g) => g.type === 'cosmetic' && !p.state.wardrobe.owned.includes(g.id)),
  );
  const wish = wishes.length && p.dice.pick(wishes);
  if (wish && buttons() >= price(wish) + NEST_EGG) p.run({ type: 'shop.buy', offer: wish.id });
}

const HELPERS = ['chime', 'boost', 'finder'];

/** Hangs up one helper from the bag at the start of an outing. */
export function unpack(p: ModelPlayer): void {
  const id = Object.keys(p.state.bag).find((i) => HELPERS.includes(p.content.itemById.get(i)!.kind));
  if (id) p.run({ type: 'item.use', item: id });
}
