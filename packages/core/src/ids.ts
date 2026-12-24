/**
 * Closed vocabularies of the game. Everything that content authors may extend
 * without touching code (realms, species, items, events...) is a plain string id.
 */

/** The spark a creature is made of. Kids learn them as "what does it need?". */
export const ELEMENTS = [
  'cozy',
  'splash',
  'bloom',
  'breeze',
  'pebble',
  'frost',
  'zap',
  'tune',
  'sweet',
  'dream',
  'shine',
  'play',
] as const;
export type ElementId = (typeof ELEMENTS)[number];

/** The feeling that the Mist has tangled up. Decides which mini game calms the creature. */
export const MOODS = ['grumpy', 'gloomy', 'shy', 'scared', 'silly', 'jumpy', 'curious', 'sleepy'] as const;
export type MoodId = (typeof MOODS)[number];

/** Ribbon seals, ordered from easiest to hardest to draw with a finger. */
export const SEALS = [
  'circle',
  'wave',
  'zigzag',
  'drop',
  'triangle',
  'heart',
  'moon',
  'spiral',
  'infinity',
  'star',
] as const;
export type SealId = (typeof SEALS)[number];

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];
export const rarityRank = (r: Rarity): number => RARITIES.indexOf(r);

/** Distance bands of a globe: 0 = porch (near home), 1 = meadow, 2 = edge. */
export const RINGS = [0, 1, 2] as const;
export type Ring = (typeof RINGS)[number];

export const DAYPARTS = ['dawn', 'day', 'dusk', 'night'] as const;
export type Daypart = (typeof DAYPARTS)[number];

/** How the player is moving through the globe. */
export const WALK_MODES = ['gps', 'steps', 'stroll'] as const;
export type WalkMode = (typeof WALK_MODES)[number];

export const AGE_BANDS = ['little', 'kid', 'tween', 'adult'] as const;
/** little = 4-6, kid = 7-9, tween = 10-17, adult = 18 and older. */
export type AgeBand = (typeof AGE_BANDS)[number];

export const COSMETIC_SLOTS = ['hat', 'outfit', 'pack', 'lantern', 'ribbon', 'trail', 'globe'] as const;
export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

export type SpeciesId = string;
export type RealmId = string;
export type ItemId = string;
export type EventId = string;
export type StageId = string;
export type OfferId = string;
export type CosmeticId = string;
export type QuestId = string;
/** Realm id used by creatures that only appear during events. */
export const FESTIVAL_REALM = 'festival';
