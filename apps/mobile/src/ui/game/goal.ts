/**
 * What a goal and a reward look like, and the words for them. Stages, festivals and quests all speak this language:
 * a child who cannot read yet understands both from the picture.
 */
import type { GameContent, Grant, Objective, SpeciesId } from '@game/core';
import { targetOf } from '@game/core';
import type { Translator } from '@game/i18n';
import type { IconName } from '../icons/names.ts';
import { iconOr } from '../icons/names.ts';

export interface GoalPicture {
  icon: IconName;
  /** Element, feeling, rarity, ring or festival, small in the corner. */
  about?: IconName;
  /** One certain Brumigo: its portrait instead of the icon. */
  speciesId?: SpeciesId;
  need: number;
  metres: boolean;
  /** Where somebody goes to do it. */
  place: 'globe' | 'garden' | 'match';
}

const ICONS: Record<Objective['kind'], IconName> = {
  walk: 'steps',
  purify: 'stage-purify',
  discover: 'stage-album',
  softspot: 'soft-spot',
  ribbon: 'ribbon',
  feeling: 'mood-curious',
  well: 'stage-well',
  feed: 'treats',
  hearts: 'heart',
  levelup: 'brumigo',
  glowup: 'glow-up',
  hatch: 'pot',
  match: 'stage-match',
  together: 'stage-together',
};

/** Everything that is not named here is done outside. */
const PLACES: Partial<Record<Objective['kind'], GoalPicture['place']>> = {
  feed: 'garden',
  hearts: 'garden',
  levelup: 'garden',
  glowup: 'garden',
  hatch: 'garden',
  match: 'match',
};

/** Whom a goal asks for. It may name several things: the most telling one is drawn and spoken about. */
type Wanted =
  | { by: 'species'; id: SpeciesId; name: string }
  | { by: 'festival'; icon: IconName }
  | { by: 'element'; id: NonNullable<Purify['element']> }
  | { by: 'mood'; id: NonNullable<Purify['mood']> }
  | { by: 'rarity'; id: NonNullable<Purify['rarity']> }
  | { by: 'meadow' | 'edge' };
type Purify = Extract<Objective, { kind: 'purify' }>;

function wantedBy(goal: Purify, content: GameContent): Wanted | undefined {
  const species = goal.speciesId ? content.speciesById.get(goal.speciesId) : undefined;
  if (species) return { by: 'species', id: species.id, name: species.name };
  if (goal.eventId) return { by: 'festival', icon: iconOr(content.eventById.get(goal.eventId)?.theme.icon) };
  if (goal.element) return { by: 'element', id: goal.element };
  if (goal.mood) return { by: 'mood', id: goal.mood };
  if (goal.rarity) return { by: 'rarity', id: goal.rarity };
  if (goal.ring) return { by: goal.ring === 1 ? 'meadow' : 'edge' };
  return undefined;
}

function cornerOf(wanted: Wanted | undefined): IconName | undefined {
  switch (wanted?.by) {
    case 'festival':
      return wanted.icon;
    case 'element':
      return `badge-${wanted.id}`;
    case 'mood':
      return `mood-${wanted.id}`;
    case 'rarity':
      return `button-${wanted.id}`;
    case 'meadow':
      return 'walk';
    case 'edge':
      return 'globe';
    default:
      return undefined;
  }
}

function iconOf(goal: Objective): IconName {
  if (goal.kind === 'ribbon' && goal.seal) return `ribbon-${goal.seal}`;
  if (goal.kind === 'feeling' && goal.mood) return `mood-${goal.mood}`;
  return ICONS[goal.kind];
}

export function pictureOf(goal: Objective, content: GameContent): GoalPicture {
  const wanted = goal.kind === 'purify' ? wantedBy(goal, content) : undefined;
  // a spool alone is only a spool: somebody who gets thread grows
  const about = goal.kind === 'levelup' ? 'thread' : cornerOf(wanted);
  return {
    // a newer server may ask for something that this version cannot draw. The words of the task are there all the same
    icon: iconOr(iconOf(goal)),
    ...(about ? { about: iconOr(about) } : {}),
    ...(wanted?.by === 'species' ? { speciesId: wanted.id } : {}),
    need: targetOf(goal),
    metres: goal.kind === 'walk',
    place: PLACES[goal.kind] ?? 'globe',
  };
}

/** Shapes are ordinary words in the middle of a sentence. Elements are names and keep their capital letter. */
const small = (word: string, t: Translator): string => word.charAt(0).toLocaleLowerCase(t.locale) + word.slice(1);

export function sentenceOf(goal: Objective, content: GameContent, t: Translator): string {
  const count = targetOf(goal);
  if (goal.kind === 'walk') return t('common.goal.walk', { distance: t.distance(count) });
  if (goal.kind === 'ribbon' && goal.seal)
    return t('common.goalFor.seal', { count, ribbon: small(t(`common.ribbon.${goal.seal}`), t) });
  if (goal.kind === 'feeling' && goal.mood)
    return t('common.goalFor.feeling', { count, mood: t(`common.mood.${goal.mood}`) });
  const wanted = goal.kind === 'purify' ? wantedBy(goal, content) : undefined;
  switch (wanted?.by) {
    case 'species':
      return t('common.goalFor.species', { count, name: wanted.name });
    case 'element':
      return t('common.goalFor.element', { count, element: t(`common.element.${wanted.id}`) });
    case 'mood':
      return t(`common.goalFor.mood.${wanted.id}`, { count });
    case 'rarity':
      return t(`common.goalFor.rarity.${wanted.id}`, { count });
    case 'festival':
    case 'meadow':
    case 'edge':
      return t(`common.goalFor.${wanted.by}`, { count });
    default:
      return t(`common.goal.${goal.kind}`, { count });
  }
}

export interface GoalProgress {
  met: boolean;
  /** 0-1 */
  share: number;
  /** How many of the wanted things are done, never more than were asked for. */
  done: number;
  /** "2 of 3" or "450 m of 800 m". */
  text: string;
}

/** `have` comes straight from the rules: with decimals for metres, and it goes on when the goal is reached. */
export function progressOf(goal: Objective, have: number, t: Translator): GoalProgress {
  const need = targetOf(goal);
  const met = have >= need;
  const done = met ? need : Math.max(0, Math.floor(have));
  const written = goal.kind === 'walk' ? t.distance : t.number;
  const shown = goal.kind === 'walk' && !met ? walked(done) : done;
  return {
    met,
    share: need > 0 ? Math.min(1, Math.max(0, have / need)) : 1,
    done,
    text: t('common.progress', { have: written(shown), need: written(need) }),
  };
}

/** Rounded down in the steps in which distances are written, so that an open goal never reads like a reached one. */
const walked = (metres: number): number => {
  const step = metres < 1000 ? 10 : 100;
  return Math.floor(metres / step) * step;
};

export interface RewardPicture {
  icon: IconName;
  speciesId?: SpeciesId;
  amount: number;
  /** "40 buttons", "2 Marshmallows", "Mossquire is waiting for you". */
  label: string;
}

/** Has the family met this one already? Nobody spoils a surprise. */
export type Met = (species: SpeciesId) => boolean;

export function rewardOf(grant: Grant, content: GameContent, t: Translator, met: Met = () => true): RewardPicture {
  switch (grant.type) {
    case 'item': {
      const item = content.itemById.get(grant.id);
      if (!item) return { icon: 'gift', amount: grant.qty, label: t('common.reward.present') };
      const label = grant.qty > 1 ? t('common.reward.items', { count: grant.qty, items: item.plural }) : item.name;
      return { icon: iconOr(item.icon, 'gift'), amount: grant.qty, label };
    }
    case 'buttons':
    case 'thread':
    case 'light':
      return {
        icon: grant.type,
        amount: grant.amount,
        label: t(`common.count.${grant.type}`, { count: grant.amount }),
      };
    case 'xp':
      return { icon: 'medal', amount: grant.amount, label: t('common.reward.xp') };
    case 'cosmetic': {
      const cosmetic = content.cosmeticById.get(grant.id);
      return {
        icon: cosmetic ? `slot-${cosmetic.slot}` : 'gift',
        amount: 1,
        label: cosmetic?.name ?? t('common.reward.present'),
      };
    }
    case 'creature':
    case 'meet':
    case 'seed': {
      const species = content.speciesById.get(grant.speciesId);
      const icon = grant.type === 'seed' ? 'pot' : 'brumigo';
      if (!species) return { icon, amount: 1, label: t('common.reward.somebody') };
      if (!met(species.id)) return { icon, speciesId: species.id, amount: 1, label: t('common.reward.somebody') };
      const label = grant.type === 'creature' ? species.name : t(`common.reward.${grant.type}`, { name: species.name });
      return { icon, speciesId: species.id, amount: 1, label };
    }
    case 'pot':
      return { icon: 'pot', amount: 1, label: t('common.reward.pot') };
    case 'pass':
      return {
        icon: 'keeper-pass',
        amount: 1,
        label: t('common.reward.pass', { days: t('common.count.days', { count: grant.days }) }),
      };
    default:
      return unknownReward(grant, t);
  }
}

/** A newer server may give something that this version does not know. `never`: a new kind in the rules is an error here until it is drawn above. */
const unknownReward = (_: never, t: Translator): RewardPicture => ({
  icon: 'gift',
  amount: 1,
  label: t('common.reward.present'),
});
