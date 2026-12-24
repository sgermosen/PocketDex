/** The closed lists of the game. The compiler asks for a word for every single id. */
import type {
  AgeBand,
  CosmeticSlot,
  Daypart,
  ElementId,
  GameErrorCode,
  MoodId,
  Rarity,
  SealId,
  SizeClass,
  WalkMode,
} from '@game/core';

type Words<Id extends string> = Readonly<Record<Id, string>>;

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
  grade: Words<'nice' | 'great' | 'perfect'>;
  cast: Words<'wick' | 'nana' | 'hurry' | 'rushling' | 'narrator'>;
  error: Words<GameErrorCode>;
}
