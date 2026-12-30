import type { ScreenTable } from '../../contracts/nav.ts';
import { JoinFamilyScreen } from './JoinFamilyScreen.tsx';
import { PairPhoneScreen } from './PairPhoneScreen.tsx';

/** One more phone at the table: the phone of a grown-up shows a code, the new one reads it. */
export const screens = {
  pairPhone: { component: PairPhoneScreen, presentation: 'full', grownUp: true },
  joinFamily: { component: JoinFamilyScreen, presentation: 'full', grownUp: true },
} satisfies ScreenTable;
