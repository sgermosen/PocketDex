/**
 * "Can this child do it on the next walk?" A quest that asks for something that does not live here, or that is too far for
 * short legs, would only disappoint. Rough expectations are enough: nothing is decided here except what is offered.
 */

import { BALANCE } from './balance.ts';
import type { GameContent, Objective, Species } from './content-types.ts';
import { heartsOf, levelCost, levelLimit } from './creature.ts';
import type { Ring } from './ids.ts';
import { matchesPurify } from './objectives.ts';
import type { SpawnTableRow } from './spawn.ts';
import { chancesNow } from './spawn.ts';
import type { PlayerState } from './state.ts';
import { clockOfDay } from './time.ts';

const Q = BALANCE.quests;
const NEAR: readonly Ring[] = [0, 1];

/** Returns the check for one player and one day. It looks at the neighbourhood only once. */
export function possibleOn(content: GameContent, state: PlayerState, day: string): (o: Objective) => boolean {
  const tables = new Map<Ring, SpawnTableRow[]>();
  const around = (ring: Ring): SpawnTableRow[] => {
    const known = tables.get(ring) ?? chancesNow(content, state, clockOfDay(day), ring);
    tables.set(ring, known);
    return known;
  };
  /** Are enough of the creatures on a normal walk the right ones? */
  const enough = (count: number, rings: readonly Ring[], counts: (s: Species, ring: Ring) => boolean): boolean => {
    const share = rings.reduce<number>(
      (sum, ring) => sum + around(ring).reduce((n, r) => n + (counts(r.species, ring) ? r.share : 0), 0),
      0,
    );
    return (share / rings.length) * Q.metPerOuting >= count * Q.fairOdds;
  };
  /** A long walk for these legs. */
  const reachM = BALANCE.walkGoals[state.profile.ageBand][2];
  const canReach = (ring: Ring): boolean =>
    ring === 0 || 2 * BALANCE.reach.ringEdges[ring - 1]! * state.safety.radiusM <= reachM;
  // on the very first day the first friend has not been chosen yet
  const { starter } = BALANCE.creature;
  const mine = Object.values(state.creatures);
  const friends = mine.length ? mine : [starter];

  return (o) => {
    switch (o.kind) {
      case 'walk':
        return state.safety.modes.steps || state.safety.modes.gps || state.safety.gentle;
      case 'purify':
        return (
          canReach(o.ring ?? 0) && enough(o.count, o.ring ? [o.ring] : NEAR, (s, ring) => matchesPurify(o, s, ring))
        );
      case 'ribbon':
        return enough(o.count, NEAR, (s) => !o.seal || s.seal === o.seal);
      case 'feeling':
        return enough(o.count, NEAR, (s) => !o.mood || s.mood === o.mood);
      case 'discover':
        return enough(o.count, NEAR, (s) => !state.album[s.id]?.purified && (!o.realm || s.realm === o.realm));
      case 'feed':
        // full friends do not eat: one friend is not enough for a picnic
        return friends.length * BALANCE.creature.feedPerDay >= o.count;
      case 'hearts':
        return friends.some((c) => heartsOf(c.love) < BALANCE.creature.hearts.length);
      case 'levelup': {
        const lowest = Math.min(...friends.map((c) => c.level));
        const income = Q.metPerOuting * BALANCE.reward.purifyThread.common;
        return (
          lowest + o.count <= levelLimit(state.level) &&
          levelCost(lowest).thread * o.count <= state.wallet.thread + income
        );
      }
      case 'hatch': {
        const growing = state.pots.flatMap((p) => (p.seed ? [p.seed.meters - p.seed.walked] : []));
        const waiting = state.pots.some((p) => !p.seed)
          ? [
              ...state.seedBox.map((s) => s.meters),
              ...content.items.flatMap((i) => (i.effect.type === 'seed' && state.bag[i.id] ? [i.effect.meters] : [])),
            ]
          : [];
        return [...growing, ...waiting].filter((m) => m <= reachM).length >= o.count;
      }
      // a Glow-Up or a Cheer-Off cannot be ordered for one certain day
      case 'glowup':
      case 'match':
        return false;
      default:
        return true;
    }
  };
}
