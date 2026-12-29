import type { ScreenTable } from '../../contracts/nav.ts';
import { EncounterScreen } from './EncounterScreen.tsx';

/** Somebody sits in the Mist. The globe opens this screen as soon as the rules know an encounter, also after a restart. */
export const screens = {
  encounter: { component: EncounterScreen, presentation: 'full' },
} satisfies ScreenTable;
