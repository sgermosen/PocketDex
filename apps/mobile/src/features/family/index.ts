import type { ScreenTable } from '../../contracts/nav.ts';
import { FamilyScreen } from './FamilyScreen.tsx';

export const screens = {
  family: { component: FamilyScreen, presentation: 'full', tab: 'family' },
} satisfies ScreenTable;
