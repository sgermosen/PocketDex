import type { ScreenTable } from '../../contracts/nav.ts';
import { AccountScreen } from './AccountScreen.tsx';

/** The door to everything that grown-ups and children do together. A grown-up opens it, also on the phone of a child. */
export const screens = {
  account: { component: AccountScreen, presentation: 'full', grownUp: true },
} satisfies ScreenTable;
