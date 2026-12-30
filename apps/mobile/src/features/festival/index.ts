import type { ScreenTable } from '../../contracts/nav.ts';
import { FestivalScreen } from './FestivalScreen.tsx';

/** The poster on the wall. With the jars at the top, because the presents of its path fly into them. */
export const screens = {
  festival: { component: FestivalScreen, presentation: 'full', hud: true },
} satisfies ScreenTable;
