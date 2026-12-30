import type { ScreenTable } from '../../contracts/nav.ts';
import { MatchScreen } from './MatchScreen.tsx';

/** A Cheer-Off against the guests of a stage. The postcard of that stage opens it, at home as well as on a walk. */
export const screens = {
  match: { component: MatchScreen, presentation: 'full' },
} satisfies ScreenTable;
