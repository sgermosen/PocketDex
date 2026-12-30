import type { ScreenTable } from '../../contracts/nav.ts';
import { SagaScreen } from './SagaScreen.tsx';
import { StageScreen } from './StageScreen.tsx';

/** The tab "Journey": where are we, what have we done, what comes next. And the postcard of one stage. */
export const screens = {
  saga: { component: SagaScreen, presentation: 'full', tab: 'saga' },
  stage: { component: StageScreen, presentation: 'sheet' },
} satisfies ScreenTable;
