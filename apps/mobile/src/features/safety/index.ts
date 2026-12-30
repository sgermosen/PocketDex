import type { ScreenTable } from '../../contracts/nav.ts';
import { useSession } from '../../state/index.ts';
import { SafetyScreen } from './SafetyScreen.tsx';

/** What a grown-up decides for each player. Whoever may change something is asked at the door; a child only reads its own page and needs no key for that. */
export const screens = {
  safety: {
    component: SafetyScreen,
    presentation: 'full',
    get grownUp() {
      return useSession.getState().role !== 'kid';
    },
  },
} satisfies ScreenTable;
