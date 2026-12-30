import type { ScreenTable } from '../../contracts/nav.ts';
import { BagScreen } from './BagScreen.tsx';

export const screens = {
  bag: { component: BagScreen, presentation: 'sheet' },
} satisfies ScreenTable;
