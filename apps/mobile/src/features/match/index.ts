import type { ScreenTable } from '../../contracts/nav.ts';
import { CoopScreen } from './coop/CoopScreen.tsx';
import { MatchScreen } from './MatchScreen.tsx';

/**
 * A Cheer-Off against the guests of a stage. The postcard of that stage opens it, at home as well as on a walk.
 * `coop` is the same with the family, everybody on the own phone.
 */
export const screens = {
  match: { component: MatchScreen, presentation: 'full' },
  coop: { component: CoopScreen, presentation: 'full' },
} satisfies ScreenTable;
