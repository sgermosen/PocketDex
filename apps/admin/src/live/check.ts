/** The check of a draft lives in `@game/content`, because the server asks it once more before it publishes anything. */
export type { LiveCheck as DraftCheck } from '@game/content';
export {
  ANNOUNCEMENT_LIMITS,
  BONUS_LIMITS,
  checkLive as checkDraft,
  isDay,
  isMonthDay,
  MULTIPLIER_LIMITS,
  newProblems,
  windowProblem,
} from '@game/content';
