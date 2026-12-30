/** Two people exchange a Brumigo, and the questions that a grown-up answers. */
import type { ScreenTable } from '../../contracts/nav.ts';
import { ApprovalsScreen } from './ApprovalsScreen.tsx';
import { TradesScreen } from './TradesScreen.tsx';

export const screens = {
  trades: { component: TradesScreen, presentation: 'full' },
  approvals: { component: ApprovalsScreen, presentation: 'full', grownUp: true },
} satisfies ScreenTable;
