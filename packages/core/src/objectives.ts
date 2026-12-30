/** One small language for goals. Quests, stages and family quests all use it. */
import type { GameEvent, GameEventType } from './commands.ts';
import type { GameContent, Objective, Species } from './content-types.ts';
import type { Ring } from './ids.ts';
import { rarityRank } from './ids.ts';
import type { PlayerState } from './state.ts';

/** The facts that can move a goal. Everything else does not have to be looked at. */
const MOVED_BY: Record<Objective['kind'], readonly GameEventType[]> = {
  walk: ['walked'],
  purify: ['purified'],
  // a full album counts as well, and that is noticed with the next step
  discover: ['purified', 'hatched', 'glowup', 'creature.joined', 'walked'],
  softspot: ['encounter.round'],
  ribbon: ['purified'],
  feeling: ['encounter.feeling'],
  well: ['well'],
  feed: ['fed'],
  hearts: ['love'],
  levelup: ['creature.level'],
  glowup: ['glowup'],
  hatch: ['hatched'],
  match: ['match.result'],
  together: ['together'],
};
/** false = a newer server or its operators have put it up for a later version: nobody can do it here, and there are no words for it. */
export const isKnownGoal = (o: Objective): boolean => Object.hasOwn(MOVED_BY, o.kind);
export const caresAbout = (o: Objective, e: GameEvent): boolean => isKnownGoal(o) && MOVED_BY[o.kind].includes(e.type);

export const targetOf = (o: Objective): number => (o.kind === 'walk' ? o.meters : o.count);

/** Does helping this creature in this ring count for the goal? */
export function matchesPurify(o: Extract<Objective, { kind: 'purify' }>, s: Species, ring: Ring): boolean {
  return (
    (!o.element || s.element === o.element) &&
    (!o.mood || s.mood === o.mood) &&
    (!o.rarity || rarityRank(s.rarity) >= rarityRank(o.rarity)) &&
    (o.ring === undefined || ring >= o.ring) &&
    (!o.realm || s.realm === o.realm) &&
    (!o.speciesId || s.id === o.speciesId) &&
    (!o.eventId || s.eventId === o.eventId)
  );
}

/** How much one event adds to an objective. */
export function gainFrom(o: Objective, e: GameEvent, state: PlayerState, content: GameContent): number {
  switch (o.kind) {
    case 'walk':
      return e.type === 'walked' && (e.mode !== 'stroll' || state.safety.gentle) ? e.meters : 0;
    case 'purify': {
      const s = e.type === 'purified' ? content.speciesById.get(e.speciesId) : undefined;
      return e.type === 'purified' && s && matchesPurify(o, s, e.ring) ? 1 : 0;
    }
    case 'discover': {
      const isNew =
        (e.type === 'purified' || e.type === 'hatched' || e.type === 'glowup' || e.type === 'creature.joined') &&
        e.isNew;
      if (!isNew) return 0;
      if (!o.realm) return 1;
      const id =
        e.type === 'purified'
          ? e.speciesId
          : e.type === 'glowup'
            ? e.to
            : e.type === 'hatched' || e.type === 'creature.joined'
              ? e.creature.speciesId
              : '';
      return content.speciesById.get(id)?.realm === o.realm ? 1 : 0;
    }
    case 'softspot':
      return e.type === 'encounter.round' && e.effect === 'soft' ? 1 : 0;
    case 'ribbon':
      return e.type === 'purified' && (!o.seal || e.seal === o.seal) ? 1 : 0;
    case 'feeling':
      return e.type === 'encounter.feeling' && e.right && (!o.mood || e.mood === o.mood) ? 1 : 0;
    case 'well':
      return e.type === 'well' ? 1 : 0;
    case 'feed':
      return e.type === 'fed' ? 1 : 0;
    case 'hearts':
      return e.type === 'love' && e.heartUp ? 1 : 0;
    case 'levelup':
      return e.type === 'creature.level' ? 1 : 0;
    case 'glowup':
      return e.type === 'glowup' ? 1 : 0;
    case 'hatch':
      return e.type === 'hatched' ? 1 : 0;
    case 'match':
      return e.type === 'match.result' && e.won ? 1 : 0;
    case 'together':
      return e.type === 'together' ? 1 : 0;
  }
}
