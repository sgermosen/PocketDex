import type { ScreenTable } from '../../contracts/nav.ts';
import { FamilyStoreScreen } from './FamilyStoreScreen.tsx';

/** The only place with real prices. Nothing in the game points here: the one door is in the room of the grown-ups. */
export const screens = {
  familyStore: { component: FamilyStoreScreen, presentation: 'full', grownUp: true },
} satisfies ScreenTable;
