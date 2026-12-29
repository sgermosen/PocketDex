import type { ScreenTable } from '../../contracts/nav.ts';
import { QuestsScreen } from './QuestsScreen.tsx';

/** The board with the quests that wait. It keeps its height, so that nothing jumps when a card becomes small. */
export const screens = {
  quests: { component: QuestsScreen, presentation: 'sheet', tall: true },
} satisfies ScreenTable;
