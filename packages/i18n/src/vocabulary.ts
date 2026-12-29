/** The closed lists of the game. The compiler asks for a word for every single id. */
import type {
  AgeBand,
  CosmeticSlot,
  Daypart,
  ElementId,
  EmoteId,
  GameErrorCode,
  MoodId,
  Objective,
  Rarity,
  SealId,
  SizeClass,
  WalkMode,
} from '@game/core';

type Words<Id extends string> = Readonly<Record<Id, string>>;
/** With a number in it, so most of them need two forms. */
type Sentences<Id extends string> = Readonly<Record<Id, string | Readonly<{ one: string; other: string }>>>;

export interface Vocabulary extends Readonly<Record<string, unknown>> {
  element: Words<ElementId>;
  mood: Words<MoodId>;
  ribbon: Words<SealId>;
  rarity: Words<Rarity>;
  daypart: Words<Daypart>;
  size: Words<SizeClass>;
  walkMode: Words<WalkMode>;
  ageBand: Words<AgeBand>;
  slot: Words<CosmeticSlot>;
  effect: Words<'soft' | 'plain' | 'prickly'>;
  /** Why the first and the second soft spot help, in the order of SOFT_SPOTS in @game/core. */
  because: Readonly<Record<ElementId, Readonly<{ first: string; second: string }>>>;
  /** Why it grumbles at the charm in GRUMBLES. */
  grumble: Words<ElementId>;
  grade: Words<'nice' | 'great' | 'perfect'>;
  /** What there is to do. */
  goal: Sentences<Objective['kind']>;
  /** The same for goals that ask for somebody certain. Feelings and rarities bend with the number in some languages. */
  goalFor: Readonly<Record<string, unknown>> & { readonly mood: Sentences<MoodId>; readonly rarity: Sentences<Rarity> };
  emote: Words<EmoteId>;
  cast: Words<'wick' | 'nana' | 'hurry' | 'rushling' | 'narrator'>;
  error: Words<GameErrorCode>;
}
