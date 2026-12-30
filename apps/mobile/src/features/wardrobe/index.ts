import type { ScreenTable } from '../../contracts/nav.ts';
import { WardrobeScreen } from './WardrobeScreen.tsx';

export const screens = {
  wardrobe: { component: WardrobeScreen, presentation: 'full' },
} satisfies ScreenTable;
