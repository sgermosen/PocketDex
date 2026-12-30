/** Rules about one owned creature. */

import { BALANCE } from './balance.ts';
import type { GameContent, GlowUp, Species } from './content-types.ts';
import type { ElementId, SpeciesId } from './ids.ts';
import { hash32 } from './rng.ts';
import type { Creature, OfferedCreature, PlayerState, SafetySettings, SizeClass, SpawnKind } from './state.ts';
import type { Clock } from './time.ts';
import { daypart } from './time.ts';

/** 0-5 full hearts from friendship points. */
export function heartsOf(love: number): number {
  let hearts = 0;
  for (const need of BALANCE.creature.hearts) if (love >= need) hearts++;
  return hearts;
}

/** Friendship points of somebody with five full hearts. More never fit in. */
export const maxLove = (): number => BALANCE.creature.hearts.at(-1)!;

/** Friendship towards the next heart, 0-1. 1 when all hearts are full. */
export function heartProgress(love: number): number {
  const steps = BALANCE.creature.hearts;
  const h = heartsOf(love);
  if (h >= steps.length) return 1;
  const from = h === 0 ? 0 : steps[h - 1]!;
  return (love - from) / (steps[h]! - from);
}

export interface Stats {
  heart: number;
  glow: number;
  zip: number;
}

export function statsOf(species: Species, level: number, hearts = 0): Stats {
  const f = (1 + (level - 1) * BALANCE.creature.statPerLevel) * (1 + hearts * BALANCE.match.heartsBonus);
  return { heart: species.stats.heart * f, glow: species.stats.glow * f, zip: species.stats.zip * f };
}

/** One number for sorting and for the "are we ready?" hint. */
export function strengthOf(species: Species, creature: Pick<Creature, 'level' | 'love'>): number {
  const s = statsOf(species, creature.level, heartsOf(creature.love));
  return Math.round(s.heart * 0.45 + s.glow * 0.45 + s.zip * 0.1);
}

export const levelCost = (level: number): { thread: number; buttons: number } => ({
  thread: BALANCE.creature.levelThread(level),
  buttons: BALANCE.creature.levelButtons(level),
});

/** Creatures cannot be more than this ahead of their keeper. */
export const levelLimit = (keeperLevel: number): number =>
  Math.min(
    BALANCE.creature.maxLevel,
    BALANCE.creature.levelLimitBase + keeperLevel * BALANCE.creature.levelLimitPerKeeper,
  );

/** What is left of a level when somebody moves in after a trade. The rest does not come back when it moves home again. */
export const levelWith = (keeperLevel: number, level: number): number => Math.min(levelLimit(keeperLevel), level);

/** Level of a creature that joins on a walk: farther out and later on they bring more along. */
export const joinLevel = (keeperLevel: number, ring: number): number => {
  const { joinPerRing, joinPerKeeperLevels } = BALANCE.creature;
  return Math.min(levelLimit(keeperLevel), 1 + ring * joinPerRing + Math.floor(keeperLevel / joinPerKeeperLevels));
};

export interface GlowUpCheck {
  glowUp: GlowUp;
  hearts: { have: number; need: number };
  thread: { have: number; need: number };
  item?: { id: string; have: number };
  when?: { need: NonNullable<GlowUp['when']>; ok: boolean };
  ready: boolean;
}

/** Everything the Glow-Up screen shows. null when this creature is already exactly right. */
export function glowUpCheck(
  state: PlayerState,
  creature: Creature,
  content: GameContent,
  clock: Clock,
  together = false,
): GlowUpCheck | null {
  const glowUp = content.speciesById.get(creature.speciesId)?.glowUp;
  // whoever has a rest (live settings) is not offered: the rule would refuse it
  if (!glowUp || content.live.disabledSpecies.includes(glowUp.to)) return null;
  const hearts = { have: heartsOf(creature.love), need: glowUp.hearts };
  const thread = { have: state.wallet.thread, need: glowUp.thread };
  const item = glowUp.item ? { id: glowUp.item, have: state.bag[glowUp.item] ?? 0 } : undefined;
  let when: GlowUpCheck['when'];
  if (glowUp.when) {
    const part = daypart(clock);
    const ok =
      glowUp.when === 'together'
        ? together
        : glowUp.when === 'walked1km'
          ? creature.sinceGlowUp >= 1000
          : glowUp.when === 'night'
            ? part === 'night' || part === 'dusk'
            : part === 'day' || part === 'dawn';
    when = { need: glowUp.when, ok };
  }
  const ready =
    hearts.have >= hearts.need && thread.have >= thread.need && (!item || item.have > 0) && (!when || when.ok);
  return { glowUp, hearts, thread, ...(item ? { item } : {}), ...(when ? { when } : {}), ready };
}

export const offeredCreature = ({ uid, speciesId, level, prismatic, size, metRealm }: Creature): OfferedCreature => ({
  uid,
  speciesId,
  level,
  prismatic,
  size,
  metRealm,
});

export interface NewCreature {
  speciesId: SpeciesId;
  origin: Creature['origin'];
  realm: string;
  now: number;
  level?: number;
  prismatic?: boolean;
  size?: SizeClass;
  love?: number;
  bound?: boolean;
}

/** Short, and different for every creature of every player. */
export function newUid(state: PlayerState): string {
  const n = state.nextUid++;
  return `${n.toString(36)}-${hash32(state.id, 'uid', n).toString(36)}`;
}

/** Adds a creature to the (draft) state and returns it. */
export function addCreature(state: PlayerState, spec: NewCreature): Creature {
  const uid = newUid(state);
  const creature: Creature = {
    uid,
    speciesId: spec.speciesId,
    level: spec.level ?? 1,
    love: spec.love ?? 0,
    prismatic: spec.prismatic ?? false,
    size: spec.size ?? 'normal',
    metAt: spec.now,
    metRealm: spec.realm,
    origin: spec.origin,
    buddyMeters: 0,
    sinceGlowUp: 0,
    ...(spec.bound ? { bound: true } : {}),
  };
  state.creatures[uid] = creature;
  if (state.team.length < BALANCE.creature.teamSize) state.team.push(uid);
  return creature;
}

/** Marks a species in the album. Returns true for a new page. */
export function markAlbum(state: PlayerState, speciesId: SpeciesId, now: number, prismatic: boolean): boolean {
  const entry = state.album[speciesId] ?? { seen: 0, purified: 0, prismatic: 0 };
  const isNew = entry.purified === 0;
  entry.purified++;
  if (prismatic) entry.prismatic++;
  entry.firstAt ??= now;
  state.album[speciesId] = entry;
  return isNew;
}

export const buddyElement = (state: PlayerState, content: GameContent): ElementId | null => {
  const buddy = state.buddy ? state.creatures[state.buddy] : undefined;
  return buddy ? (content.speciesById.get(buddy.speciesId)?.element ?? null) : null;
};

/** May this creature change hands? Starters, guest progress, store gifts and helpers in use may not. */
export function canTrade(state: PlayerState, creature: Creature): boolean {
  return (
    !creature.bound &&
    !creature.favourite &&
    creature.origin !== 'starter' &&
    state.buddy !== creature.uid &&
    !state.team.includes(creature.uid)
  );
}

/** Whom a player may trade with: somebody of the own family, or a friend whom a grown-up has approved. */
export const tradesWith = ({ trading }: Pick<SafetySettings, 'trading'>, relation: 'family' | 'friend'): boolean =>
  trading === 'approved' || (trading === 'family' && relation === 'family');

/** Is this still the one that was shown? With a level more it is; after a Glow-Up it is somebody else. */
export const stillAsShown = (shown: OfferedCreature, now: OfferedCreature): boolean =>
  now.uid === shown.uid &&
  now.speciesId === shown.speciesId &&
  now.prismatic === shown.prismatic &&
  now.size === shown.size &&
  now.level >= shown.level;

export const isSpawnKind = (origin: Creature['origin']): origin is SpawnKind =>
  origin === 'wild' || origin === 'walkby' || origin === 'trail' || origin === 'called' || origin === 'stage';
