import type { ScreenTable } from '../../contracts/nav.ts';
import { ParentsScreen } from './ParentsScreen.tsx';
import { ReportScreen } from './ReportScreen.tsx';

/** The room behind the teacup: how is my child, does somebody ask me something, where do I change a rule. */
export const screens = {
  parents: { component: ParentsScreen, presentation: 'full', grownUp: true },
  report: { component: ReportScreen, presentation: 'full', grownUp: true },
} satisfies ScreenTable;
