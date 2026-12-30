/** All authored data of the game. */
import type { GameContent, LiveConfig, RawContent } from '@game/core';
import { createContent } from '@game/core';
import { cosmetics } from './cosmetics.ts';
import type { FestivalModule } from './festivals/index.ts';
import type { RealmModule } from './realms/index.ts';
import { festivalModules } from './festivals/index.ts';
import { items } from './items.ts';
import { offers } from './offers.ts';
import { quests } from './quests.ts';
import { realmModules } from './realms/index.ts';
import { seedPools } from './seed-pools.ts';
import { translations } from './languages.ts';
import { translateContent } from './translate.ts';

/** Puts globes and festivals together with the shared data. */
export function assemble(realms: RealmModule[], festivals: FestivalModule[]): RawContent {
  const species = [...realms, ...festivals].flatMap((m) => m.species).sort((a, b) => a.no - b.no);
  return {
    species,
    realms: realms.map((m) => m.realm).sort((a, b) => a.order - b.order),
    items,
    cosmetics,
    offers,
    events: festivals.map((m) => m.festival),
    quests,
    seedPools: seedPools(species),
    starters: ['fortling', 'plumpo', 'snoozle'],
  };
}

export const rawContent: RawContent = assemble(realmModules, festivalModules);

/** Shipped content without live changes. */
export const content: GameContent = createContent(rawContent);

const translated = new Map<string, RawContent>([['en', rawContent]]);
/** The authored data with the texts of a language (two letters). Unknown languages get English. */
export function rawContentIn(language: string): RawContent {
  const known = translated.get(language);
  if (known) return known;
  const texts = translations[language];
  if (!texts) return rawContent;
  const raw = translateContent(rawContent, texts);
  translated.set(language, raw);
  return raw;
}

/** Shipped content with the changes made in the admin console, in the language of the player. */
export const contentWith = (live: LiveConfig, language = 'en'): GameContent => createContent(rawContentIn(language), live);

export { translations } from './languages.ts';
export { goneIds, idsOf } from './released.ts';
export type { Ids } from './released.ts';
export type { LiveCheck } from './live-check.ts';
export { FESTIVAL_GIVES, sameData } from './live-gifts.ts';
export {
  ANNOUNCEMENT_LIMITS,
  BONUS_LIMITS,
  checkLive,
  contentWithDraft,
  festivalsOf,
  isDay,
  isMonthDay,
  MULTIPLIER_LIMITS,
  MULTIPLIER_NAMES,
  newProblems,
  offersOf,
  PLATFORM_NAMES,
  windowProblem,
} from './live-check.ts';
export { RUNS_OUT, validateContent } from './validate.ts';
export type { ContentProblem } from './validate.ts';
export type { FestivalModule } from './festivals/index.ts';
export type { RealmModule } from './realms/index.ts';
export type { ContentTranslation, CreatureText, FestivalText, GlobeText, SharedText, StageText, TaskText } from './translate.ts';
export { missingTexts, translateContent } from './translate.ts';
export { FORBIDDEN_WORDS, forbiddenWord, WHY_NOT } from './words.ts';
export type { Why } from './words.ts';
