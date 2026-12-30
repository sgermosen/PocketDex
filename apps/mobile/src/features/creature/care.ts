/** What one friend can have, and what is still on its way. Every rule comes from @game/core: here it is only put in order. */
import type { Clock, Creature, GameContent, GameErrorCode, GlowUp, ItemDef, PlayerState, Species } from '@game/core';
import { BALANCE, dayKey, execute, glowUpCheck, levelCost, levelLimit } from '@game/core';

export interface TreatInBag {
  item: ItemDef;
  count: number;
  favourite: boolean;
}
/** Only what is really there, the favourite first. */
export function treatsFor(
  { bag }: Pick<PlayerState, 'bag'>,
  species: Pick<Species, 'treat'>,
  content: Pick<GameContent, 'items'>,
): TreatInBag[] {
  const there = content.items.flatMap((item): TreatInBag[] => {
    const count = bag[item.id] ?? 0;
    return item.kind === 'treat' && count > 0 ? [{ item, count, favourite: item.id === species.treat }] : [];
  });
  return [...there.filter(({ favourite }) => favourite), ...there.filter(({ favourite }) => !favourite)];
}

/** Treats of this day. The day of the player changes only with the next command, so the clock is asked. */
export const eatenToday = ({ fedDay, fedCount }: Pick<Creature, 'fedDay' | 'fedCount'>, clock: Clock): number =>
  fedDay === dayKey(clock) ? (fedCount ?? 0) : 0;
export const TREATS_A_DAY = BALANCE.creature.feedPerDay;

export interface LevelStep {
  /** What the next level costs. */
  cost: { thread: number; buttons: number };
  /** What the rules say, null = it can grow now. */
  refusal: GameErrorCode | null;
  /** With `notEnoughMoney`: so much more of each. */
  missing?: { thread: number; buttons: number };
  /** With `locked`: the keeper level from which it goes on. */
  keeperLevel?: number;
}
export function levelStep(player: PlayerState, creature: Creature, content: GameContent, clock: Clock): LevelStep {
  const cost = levelCost(creature.level);
  const tried = execute(player, { type: 'creature.level', uid: creature.uid }, { ...clock, content });
  if (tried.ok) return { cost, refusal: null };
  if (tried.error === 'notEnoughMoney') {
    const { thread, buttons } = player.wallet;
    const missing = { thread: Math.max(0, cost.thread - thread), buttons: Math.max(0, cost.buttons - buttons) };
    return { cost, refusal: tried.error, missing };
  }
  if (tried.error === 'locked') {
    let keeperLevel = player.level + 1;
    while (levelLimit(keeperLevel) <= creature.level) keeperLevel++;
    return { cost, refusal: tried.error, keeperLevel };
  }
  return { cost, refusal: tried.error };
}

export type GlowStepKind = 'hearts' | 'thread' | 'item' | NonNullable<GlowUp['when']>;
export interface GlowStep {
  kind: GlowStepKind;
  have: number;
  need: number;
  ok: boolean;
  /** With `item`: which one. */
  item?: string;
}
/** Metres of the wish "1 km side by side". */
const KILOMETRE = 1_000;

/**
 * Everything that the Glow-Up of this one asks for, in the order in which it is shown. null = it is exactly right as it is.
 * "For two" is asked on the screen of the Glow-Up itself, so here it is always possible.
 */
export function glowSteps(
  player: PlayerState,
  creature: Creature,
  content: GameContent,
  clock: Clock,
): GlowStep[] | null {
  const check = glowUpCheck(player, creature, content, clock, true);
  if (!check) return null;
  const { hearts, thread, item, when } = check;
  const steps: GlowStep[] = [
    { kind: 'hearts', ...hearts, ok: hearts.have >= hearts.need },
    { kind: 'thread', ...thread, ok: thread.have >= thread.need },
  ];
  if (item) steps.push({ kind: 'item', item: item.id, have: item.have, need: 1, ok: item.have > 0 });
  if (when)
    steps.push(
      when.need === 'walked1km'
        ? { kind: when.need, have: creature.sinceGlowUp, need: KILOMETRE, ok: when.ok }
        : { kind: when.need, have: when.ok ? 1 : 0, need: 1, ok: when.ok },
    );
  return steps;
}

/** The one thing that the page offers in large. The great moment comes first. */
export function bigStep(
  player: PlayerState,
  creature: Creature,
  content: GameContent,
  clock: Clock,
): 'glowUp' | 'level' | null {
  if (glowSteps(player, creature, content, clock)?.every(({ ok }) => ok)) return 'glowUp';
  return levelStep(player, creature, content, clock).refusal === null ? 'level' : null;
}

export interface LetGo {
  /** Why it stays, null = it may move out. */
  why: 'favourite' | 'buddy' | 'team' | 'last' | null;
  /** What the family gets. */
  thread: number;
}
export function letGo(
  player: Pick<PlayerState, 'creatures' | 'buddy' | 'team'>,
  uid: string,
  content: Pick<GameContent, 'speciesById'>,
): LetGo {
  const creature = player.creatures[uid];
  const species = creature && content.speciesById.get(creature.speciesId);
  const { releaseThread, releasePerLevel } = BALANCE.creature;
  const thread = species ? releaseThread[species.rarity] + (creature.level - 1) * releasePerLevel : 0;
  const why = creature?.favourite
    ? 'favourite'
    : player.buddy === uid
      ? 'buddy'
      : player.team.includes(uid)
        ? 'team'
        : Object.keys(player.creatures).length <= 1
          ? 'last'
          : null;
  return { why, thread };
}

/** The team after somebody has joined or left. null = three are there already, and one of them has to sit down first. */
export function teamWith(team: readonly string[], uid: string): string[] | null {
  if (team.includes(uid)) return team.filter((one) => one !== uid);
  return team.length < BALANCE.creature.teamSize ? [...team, uid] : null;
}
/** The new one takes exactly the place of the one who sits down: the first of a team begins the Cheer-Off. */
export const teamInstead = (team: readonly string[], leaves: string, joins: string): string[] =>
  team.map((one) => (one === leaves ? joins : one));
