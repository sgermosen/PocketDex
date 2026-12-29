import type { ScreenTable } from '../../contracts/nav.ts';
import { GlobeScreen } from './GlobeScreen.tsx';
import { WaysSheet } from './WaysSheet.tsx';

/** The neighbourhood as a snow globe. Everything begins and ends here. */
export const screens = {
  globe: { component: GlobeScreen, presentation: 'full', tab: 'globe' },
  ways: { component: WaysSheet, presentation: 'sheet' },
} satisfies ScreenTable;
